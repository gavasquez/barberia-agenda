export interface AvailabilityUpdateEvent {
  date: string;
  barberId?: string;
  reason?: string;
  ts?: number;
}

export interface IRealtimeClient {
  readonly connected: boolean;
  readonly socketId: string | null;
  connect(): void;
  disconnect(): void;
  holdSlot(date: string, barberId: string, time: string): void;
  releaseSlot(): void;
  onAvailabilityUpdate(listener: (ev: AvailabilityUpdateEvent) => void): () => void;
  onConfigUpdate(listener: () => void): () => void;
  onConnectionChange(listener: (connected: boolean) => void): () => void;
}
