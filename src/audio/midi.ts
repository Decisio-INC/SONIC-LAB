import type { MidiDeviceInfo } from '../types/sonic';

export interface MidiCallbacks {
  onDevicesChange: (devices: MidiDeviceInfo[], status: 'unsupported' | 'denied' | 'ready') => void;
  onNoteOn: (note: number, velocity: number, channel: number, deviceName: string) => void;
  onNoteOff: (note: number, channel: number, deviceName: string) => void;
  onCC: (cc: number, value: number, channel: number, deviceName: string) => void;
}

/**
 * Real Web MIDI API controller — never fakes connected hardware.
 */
export class RealMidiController {
  private access: MIDIAccess | null = null;
  private callbacks: MidiCallbacks;

  constructor(callbacks: MidiCallbacks) {
    this.callbacks = callbacks;
  }

  async connect(): Promise<void> {
    if (typeof navigator === 'undefined' || typeof navigator.requestMIDIAccess !== 'function') {
      this.callbacks.onDevicesChange([], 'unsupported');
      return;
    }

    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
      this.bindInputs();
      this.access.onstatechange = () => this.bindInputs();
    } catch {
      this.callbacks.onDevicesChange([], 'denied');
    }
  }

  private bindInputs(): void {
    if (!this.access) return;
    const devices: MidiDeviceInfo[] = [];

    this.access.inputs.forEach((input) => {
      devices.push({
        id: input.id,
        name: input.name || 'Périphérique MIDI',
        manufacturer: input.manufacturer || 'Inconnu',
        state: input.state,
      });

      input.onmidimessage = (evt: MIDIMessageEvent) => {
        if (!evt.data || evt.data.length < 2) return;
        const status = evt.data[0] & 0xf0;
        const channel = evt.data[0] & 0x0f;
        const data1 = evt.data[1];
        const data2 = evt.data[2] ?? 0;
        const devName = input.name || 'MIDI';

        if (status === 0x90 && data2 > 0) {
          this.callbacks.onNoteOn(data1, data2 / 127, channel, devName);
        } else if (status === 0x80 || (status === 0x90 && data2 === 0)) {
          this.callbacks.onNoteOff(data1, channel, devName);
        } else if (status === 0xb0) {
          this.callbacks.onCC(data1, data2 / 127, channel, devName);
        }
      };
    });

    this.callbacks.onDevicesChange(devices, 'ready');
  }

  disconnect(): void {
    if (!this.access) return;
    this.access.inputs.forEach((input) => {
      input.onmidimessage = null;
    });
    this.access.onstatechange = null;
  }
}
