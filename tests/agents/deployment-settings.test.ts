import { expect, it } from 'vitest';
import { deploymentError, deploymentSchema } from '@/modules/core/agents/deployment-settings';

function registration() {
  return deploymentSchema.parse({
    definition: { serviceProjects: [{ path: 'Src/ExampleService' }] },
    profiles: [{
      actions: ['REGISTER', 'START'], components: ['ExampleService'],
      target: {
        name: 'Internal', environment: 'Development', timeoutSeconds: 120,
        destinations: { ExampleService: 'C:/Deploy/ExampleService' },
        serviceNames: { ExampleService: 'ExampleService' },
        serviceProfiles: {
          ExampleService: { executable: 'ExampleService.exe', identity: 'NT SERVICE\\ExampleService', startup: 'Manual' },
        },
      },
    }],
  });
}

it('accepts registration and startup with or without an HTTP readiness check', () => {
  const deployment = registration();
  const profile = deployment.profiles[0].target.serviceProfiles.ExampleService;
  expect(deploymentError(deployment)).toBeUndefined();
  profile.readinessUrl = 'http://127.0.0.1:9100/ready';
  expect(deploymentError(deployment)).toBeUndefined();
  profile.readinessUrl = null;
  expect(deploymentError(deployment)).toBeUndefined();
});

it('keeps the existing readiness requirement for profiled START and RESTART alone', () => {
  const deployment = registration();
  for (const action of ['START', 'RESTART']) {
    deployment.profiles[0].actions = [action];
    expect(deploymentError(deployment)).toBe('MissingReadiness');
  }
});

it('still requires registration details and a timeout without a readiness URL', () => {
  const deployment = registration();
  const target = deployment.profiles[0].target;
  target.timeoutSeconds = null;
  expect(deploymentError(deployment)).toBe('MissingRegistration');
  target.timeoutSeconds = 120;
  target.serviceProfiles = {};
  expect(deploymentError(deployment)).toBe('MissingRegistration');
});
