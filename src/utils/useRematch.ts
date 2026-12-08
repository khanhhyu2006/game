import { useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import { GameType } from '../types/game';
import { NetworkMessage, newNetworkId, publishRealtimeMessage, registerNextMatch } from '../services/realtimeNetworkService';

type Stage = 'invite' | 'accept' | 'decline' | 'start';
type Phase = 'incoming' | 'outgoing' | 'accepted' | 'starting';
type Invitation = { id: string; phase: Phase };
type MatchParams = { pin?: string; mode?: string; role?: string; p1Name?: string; p2Name?: string; timer?: string };

export function useRematch(game: GameType, key: string | undefined, params: MatchParams) {
  const current = useRef<Invitation | undefined>(undefined);
  const mounted = useRef(false);
  const sends = useRef(0);
  const declined = useRef<string | undefined>(undefined);
  const [invitation, setInvitation] = useState<Invitation>();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const name = (params.role === 'guest' ? params.p2Name : params.p1Name) || 'Người chơi';

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function show(next?: Invitation, notice = '') {
    current.current = next;
    setInvitation(next);
    setMessage(notice);
    setVisible(true);
  }

  function enter(id: string) {
    if (!key || !registerNextMatch(key, id)) {
      setMessage('Không mở được ván mới. Hãy quay lại sảnh để kết nối lại.');
      return;
    }
    current.current = undefined;
    router.replace({ pathname: `/${game}`, params: { ...params, matchKey: id } });
  }

  async function send(stage: Stage, target: Invitation) {
    if (!key || !mounted.current) return;
    sends.current++;
    setBusy(true);
    setMessage('');
    const sent = await publishRealtimeMessage(key, {
      type: 'GAME_REMATCH', senderName: name, data: { stage, id: target.id },
    });
    if (!mounted.current) return;
    sends.current--;
    setBusy(sends.current > 0);
    if (current.current !== target) return;
    if (!sent) {
      setMessage('Kết nối bị gián đoạn. Bạn có thể gửi lại.');
      return;
    }
    if (stage === 'decline') {
      declined.current = target.id;
      current.current = undefined;
      setInvitation(undefined);
      setVisible(false);
    }
    if (stage === 'start') enter(target.id);
  }

  function request() {
    if (!key) return;
    setVisible(true);
    if (current.current || sends.current > 0) return;
    const target: Invitation = { id: newNetworkId(), phase: 'outgoing' };
    show(target);
    void send('invite', target);
  }

  function accept(target: Invitation) {
    const accepted: Invitation = { ...target, phase: 'accepted' };
    show(accepted);
    void send('accept', accepted);
  }

  function receive(event: NetworkMessage) {
    if (!mounted.current || event.type !== 'GAME_REMATCH') return;
    const { id, stage } = event.data || {};
    if (typeof id !== 'string' || !/^[a-z0-9]{8,64}$/.test(id) || id === key) return;
    const active = current.current;

    if (stage === 'invite') {
      if (id === declined.current && key) {
        void publishRealtimeMessage(key, { type: 'GAME_REMATCH', senderName: name, data: { stage: 'decline', id } });
        return;
      }
      if (!active) {
        show({ id, phase: 'incoming' });
      } else if (active.phase === 'outgoing' && id < active.id) {
        // Both already asked for a new round. Keep the same invitation on both devices.
        accept({ id, phase: 'incoming' });
      } else if (active.phase === 'accepted' && active.id === id && sends.current === 0) {
        void send('accept', active);
      }
      return;
    }

    if (!active || active.id !== id) return;
    if (stage === 'decline' && active.phase === 'outgoing') {
      show(undefined, 'Đối thủ từ chối chơi ván mới. Ván hiện tại vẫn được giữ.');
    } else if (stage === 'accept' && active.phase === 'outgoing') {
      const start: Invitation = { id, phase: 'starting' };
      show(start);
      void send('start', start);
    } else if (stage === 'start' && active.phase === 'accepted') {
      enter(id);
    }
  }

  function approve() {
    const active = current.current;
    if (active?.phase === 'incoming' && sends.current === 0) accept(active);
  }

  function reject() {
    const active = current.current;
    if (active?.phase === 'incoming' && sends.current === 0) void send('decline', active);
  }

  function retry() {
    const active = current.current;
    if (!active || sends.current > 0) return;
    if (active.phase === 'outgoing') void send('invite', active);
    if (active.phase === 'accepted') void send('accept', active);
    if (active.phase === 'starting') void send('start', active);
  }

  return { visible, invitation, busy, message, request, receive, approve, reject, retry,
    close: () => setVisible(false) };
}

