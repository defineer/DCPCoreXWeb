import { X509Certificate, createHash, createPrivateKey } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';

const existing = 'C:/Work/DCPCore/Src/Common/DCP.Core.Common/Docs/Deployment/Host/certificate/ngnix';
const host = process.env.DCP_HTTPS_HOST ?? 'dcpcore.com';
const certificate = resolve(process.env.DCP_TLS_CERT ?? existing + '/dcpcore.crt');
const privateKey = resolve(process.env.DCP_TLS_KEY ?? existing + '/dcpcore.key');
if (!process.env.DCP_API_UPSTREAM) throw new Error('Set DCP_API_UPSTREAM to the local CoreService origin.');
const upstream = new URL(process.env.DCP_API_UPSTREAM);
if (!/^[a-zA-Z0-9.-]+$/.test(host) || upstream.protocol !== 'http:' ||
    !['localhost', '127.0.0.1', '[::1]'].includes(upstream.hostname) ||
    upstream.pathname !== '/' || upstream.username || upstream.password || upstream.search || upstream.hash) {
  throw new Error('Use a valid TLS hostname and a plain HTTP loopback CoreService origin.');
}
const cert = new X509Certificate(await readFile(certificate));
if (!cert.checkHost(host) || !cert.checkPrivateKey(createPrivateKey(await readFile(privateKey)))) {
  throw new Error('The configured certificate and key must match the HTTPS hostname.');
}
if (Date.now() < Date.parse(cert.validFrom) || Date.now() > Date.parse(cert.validTo)) {
  throw new Error('The configured certificate is outside its validity period.');
}

function port(input, fallback) {
  const value = Number(input ?? fallback);
  if (!Number.isInteger(value) || value < 1 || value > 65535) throw new Error('Invalid HTTP or HTTPS port.');
  return String(value);
}
function quoted(path) {
  const value = path.replaceAll('\\', '/');
  if (/["\r\n$]/.test(value)) throw new Error('Unsupported character in an NGINX path.');
  return '"' + value + '"';
}
const bind = process.env.DCP_NGINX_BIND ?? '';
if (bind && bind !== '127.0.0.1') throw new Error('DCP_NGINX_BIND may be set to 127.0.0.1 for local verification.');
const https = port(process.env.DCP_HTTPS_PORT, bind ? 18443 : 443);
const http = bind ? null : port(process.env.DCP_HTTP_PORT, 80);
if (http === https) throw new Error('Use different HTTP and HTTPS ports.');
const mimeTypes = process.env.DCP_NGINX_MIME ? resolve(process.env.DCP_NGINX_MIME) : 'conf/mime.types';
const webHostCertificate = process.env.DCP_WEB_HOST_CERT;
const webHostMap = webHostCertificate ? [
  '    map "$uri|$http_authorization|$http_cookie" $browser_api_upstream {',
  '        default https://127.0.0.1:54343;',
  '        ~*^/api/session(?:/|[|]) https://127.0.0.1:54343;',
  '        "~*[|].*__Host-DCP-Session=" https://127.0.0.1:54343;',
  '        "~*^[^|]+[|]Bearer[ ]" $api_upstream;',
  '    }',
  '',
].join('\n') : '';
const webHostTls = webHostCertificate ? [
  '            proxy_ssl_name localhost;',
  '            proxy_ssl_server_name on;',
  '            proxy_ssl_verify on;',
  '            proxy_ssl_trusted_certificate ' + quoted(resolve(webHostCertificate)) + ';',
].join('\n') : '';
if (webHostCertificate) {
  const webHostCert = new X509Certificate(await readFile(resolve(webHostCertificate)));
  if (!webHostCert.checkHost('localhost')) throw new Error('The WebApplication certificate must match localhost.');
}

const viteDevelopment = process.env.DCP_VITE_DEV === '1';
const httpsAuthority = host + (https === '443' ? '' : ':' + https);
let viteScriptHashes = '';
if (viteDevelopment) {
  if (bind !== '127.0.0.1' || !webHostCertificate) {
    throw new Error('Vite mode requires a loopback NGINX listener and a WebApplication certificate.');
  }
  const response = await fetch('http://127.0.0.1:5174/', { signal: AbortSignal.timeout(5000) });
  const html = await response.text();
  if (!response.ok || !html.includes('/@vite/client')) {
    throw new Error('Start the local DCPCoreXWeb Vite server before generating its NGINX configuration.');
  }
  viteScriptHashes = Array.from(html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script>/gi),
    ([, script]) => " 'sha256-" + createHash('sha256').update(script.replace(/\r\n?/g, '\n')).digest('base64') + "'").join('');
}
const viteUpgradeMap = viteDevelopment ? [
  '    map $http_upgrade $vite_connection {',
  '        default upgrade;',
  "        '' close;",
  '    }',
].join('\n') : '';
const uiLocations = viteDevelopment ? [
  '        location / {',
  '            proxy_pass http://127.0.0.1:5174;',
  '            proxy_http_version 1.1;',
  '            proxy_set_header Host 127.0.0.1:5174;',
  '            proxy_set_header Upgrade $http_upgrade;',
  '            proxy_set_header Connection $vite_connection;',
  '            proxy_set_header Cookie "";',
  '            proxy_set_header Authorization "";',
  '        }',
].join('\n') : [
  '        location /assets/ { try_files $uri =404; }',
  '        location /images/ { try_files $uri =404; }',
  '        location / { try_files $uri $uri/ /index.html; }',
].join('\n');

const httpRedirect = http ? [
  '    server {',
  '        listen ' + http + ';',
  '        server_name ' + host + ';',
  '        return 308 https://' + httpsAuthority + '$request_uri;',
  '    }',
  '',
].join('\n') : '';

const settings = {
  VITE_UPGRADE_MAP: viteUpgradeMap, VITE_SCRIPT_HASHES: viteScriptHashes, UI_LOCATIONS: uiLocations,
  VITE_CONNECT_SOURCE: ' wss://' + httpsAuthority,
  HOST: host, BIND: bind ? bind + ':' : '', HTTP_REDIRECT: httpRedirect, HTTPS_PORT: https, HTTPS_SUFFIX: https === '443' ? '' : ':' + https,
  DIST: quoted(resolve('dist')), CERTIFICATE: quoted(certificate), PRIVATE_KEY: quoted(privateKey),
  UPSTREAM: upstream.origin, MIME_TYPES: quoted(mimeTypes),
  WEB_HOST_MAP: webHostMap, WEB_HOST_TLS: webHostTls, API_DESTINATION: webHostCertificate ? '$browser_api_upstream' : '$api_upstream',
};
const template = await readFile(new URL('../deploy/nginx.conf.template', import.meta.url), 'utf8');
const output = resolve('.local/nginx.conf');
await mkdir(dirname(output), { recursive: true });
await writeFile(output, template.replace(/@([A-Z_]+)@/g, (_, key) => settings[key]));
console.log('Generated ' + output + ' for ' + host + '. Certificate hostname, key match and validity verified.');
