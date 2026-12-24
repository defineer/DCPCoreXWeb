import { HubConnectionBuilder, HubConnectionState, HttpTransportType, LogLevel, type HubConnection, type ISubscription } from '@microsoft/signalr';

export type LiveStatus = 'Connecting' | 'Connected' | 'Reconnecting' | 'Disconnected';
export type LiveTopic = { method: 'WatchRun'; id: string };
type Listener = (status: LiveStatus, reload: boolean) => void;
type Watch = {
  topic: LiveTopic;
  listeners: Set<Listener>;
  status: LiveStatus;
  stream?: ISubscription<unknown>;
  timer?: number;
  failures: number;
};
const delays = [1000, 3000, 10000, 30000];

// A session shares one connection. Each topic owns its stream and retry budget.
export class LiveUpdates {
  private connection?: HubConnection;
  private watches = new Map<string, Watch>();
  private retry?: number;
  private failures = 0;

  constructor(private readonly csrf: string) {}

  subscribe(topic: LiveTopic, listener: Listener) {
    const key = JSON.stringify([topic.method, topic.id]);
    let watch = this.watches.get(key);
    if (!watch) {
      watch = { topic, listeners: new Set(), status: 'Connecting', failures: 0 };
      this.watches.set(key, watch);
    }
    watch.listeners.add(listener);
    listener(watch.status, watch.status === 'Connected');
    this.connect();
    if (this.connection?.state === HubConnectionState.Connected) this.open(this.connection, watch);
    return () => {
      watch.listeners.delete(listener);
      if (watch.listeners.size) return;
      this.release(watch);
      if (this.watches.get(key) === watch) this.watches.delete(key);
      if (!this.watches.size) this.stop();
    };
  }

  reconnect() {
    this.failures = 0;
    window.clearTimeout(this.retry);
    this.retry = undefined;
    for (const watch of this.watches.values()) {
      if (watch.status === 'Connected') continue;
      this.release(watch);
      watch.failures = 0;
      this.notify(watch, 'Reconnecting');
      if (this.connection?.state === HubConnectionState.Connected) this.open(this.connection, watch);
    }
    this.connect();
  }

  stop() {
    window.clearTimeout(this.retry);
    this.retry = undefined;
    this.failures = 0;
    const connection = this.connection;
    this.connection = undefined;
    for (const watch of this.watches.values()) this.release(watch);
    this.watches.clear();
    void connection?.stop().catch(() => {});
  }

  private notify(watch: Watch, status: LiveStatus, reload = false) {
    watch.status = status;
    for (const listener of watch.listeners) listener(status, reload);
  }

  private release(watch: Watch) {
    window.clearTimeout(watch.timer);
    watch.timer = undefined;
    const stream = watch.stream;
    watch.stream = undefined;
    stream?.dispose();
  }

  private connect() {
    if (this.connection || this.retry !== undefined || !this.watches.size) return;
    const hub = new HubConnectionBuilder()
      .withUrl('/api/live', { transport: HttpTransportType.WebSockets, headers: { 'X-DCP-CSRF': this.csrf } })
      .configureLogging(LogLevel.None).build();
    this.connection = hub;
    const lost = () => {
      if (this.connection !== hub) return;
      this.connection = undefined;
      const delay = delays[this.failures++];
      for (const watch of this.watches.values()) {
        this.release(watch);
        this.notify(watch, delay === undefined ? 'Disconnected' : 'Reconnecting');
      }
      if (delay !== undefined) this.retry = window.setTimeout(() => {
        this.retry = undefined;
        this.connect();
      }, delay);
    };
    hub.onclose(lost);
    void hub.start().then(() => {
      if (this.connection === hub) for (const watch of this.watches.values()) this.open(hub, watch);
    }).catch(lost);
  }

  private open(hub: HubConnection, watch: Watch) {
    if (watch.stream || watch.timer !== undefined || watch.status === 'Disconnected') return;
    const failed = () => {
      if (this.connection !== hub || watch.stream !== stream) return;
      this.release(watch);
      const delay = delays[watch.failures++];
      this.notify(watch, delay === undefined ? 'Disconnected' : 'Reconnecting');
      if (delay !== undefined) watch.timer = window.setTimeout(() => {
        watch.timer = undefined;
        if (this.connection === hub) this.open(hub, watch);
      }, delay);
    };
    const stream = hub.stream<unknown>(watch.topic.method, watch.topic.id, this.csrf).subscribe({
      next: hint => {
        if (this.connection !== hub || watch.stream !== stream) return;
        if (hint !== 'ready' && hint !== 'changed') return;
        window.clearTimeout(watch.timer);
        watch.timer = undefined;
        this.failures = watch.failures = 0;
        // Ready closes the gap between the initial read and registration, including on reconnect.
        this.notify(watch, 'Connected', true);
      },
      error: failed, complete: failed,
    });
    watch.stream = stream;
    watch.timer = window.setTimeout(failed, 20000);
  }
}
