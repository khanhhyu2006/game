import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Header } from '../../components/common/Header';
import { useTheme } from '../../theme/ThemeContext';
import { safeGoBack } from '../../utils/navigation';
import { loadPlayerElo, loadUserSettings } from '../../services/storageService';
import {
  getLocalDeviceId, listLanRooms, newNetworkId, parseLanEndpoint, probeOnlineRoom, publishRealtimeMessage,
  queryRoomExists, registerMatch, RoomListing, subscribeToRoom,
} from '../../services/realtimeNetworkService';
import { GameType } from '../../types/game';
import { generateRoomPin } from '../../services/multiplayerService';
import { GameArtwork } from '../../components/common/GameArtwork';
import { FindNumberRange } from '../../types/findnumber';

const games = {
  cotuong: 'Cờ Tướng', coganh: 'Cờ Gánh', caro: 'Cờ Caro', oanquan: 'Ô Ăn Quan',
  battleship: 'Bắn Thuyền', findnumber: 'Tìm Số', rps: 'Kéo Búa Bao',
} satisfies Record<GameType, string>;
const gameKeys = Object.keys(games) as GameType[];

const tabs = [
  { id: 'online', label: 'Internet', icon: 'globe-outline' },
  { id: 'lan', label: 'Wi-Fi LAN', icon: 'wifi-outline' },
  { id: 'rank', label: 'Điểm Elo', icon: 'trophy-outline' },
] as const;

type Tab = typeof tabs[number]['id'];
type Guest = { id: string; name: string; request: string };
type Room = RoomListing & { endpoint?: string; guest?: Guest; timer: number; numberRange: FindNumberRange };

function announce(room: Room) {
  return publishRealtimeMessage(room.pin, {
    type: 'ROOM_ANNOUNCE',
    senderName: room.hostName,
    data: { gameType: room.gameType, occupied: !!room.guest, session: room.session, turnTimer: room.timer, numberRange: room.numberRange },
  }, room.endpoint);
}

function LobbyButton({ label, icon, onPress, disabled }: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { theme: { colors } } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.button, { backgroundColor: colors.primary },
        (pressed || disabled) && styles.dim]}>
      <Ionicons name={icon} size={19} color="#fff" />
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function GameOptions({ selected, timer, numberRange, disabled, onChange }: {
  selected: GameType;
  timer: number;
  numberRange: FindNumberRange;
  disabled?: boolean;
  onChange: (game: GameType, timer: number, numberRange: FindNumberRange) => void;
}) {
  const { theme: { colors } } = useTheme();
  return (
    <>
      <View style={styles.games}>
        {gameKeys.map((game) => <Pressable key={game} disabled={disabled} accessibilityRole="button"
          accessibilityState={{ selected: selected === game }} onPress={() => onChange(game, game === selected ? timer : 30, game === 'findnumber' ? numberRange : 50)}
          style={[styles.chip, { borderColor: selected === game ? colors.primary : colors.border,
            backgroundColor: selected === game ? colors.surfaceAlt : colors.surface }]}>
          <GameArtwork gameType={game} size={26} />
          <Text style={{ color: colors.text, fontWeight: selected === game ? '800' : '500' }}>{games[game]}</Text>
        </Pressable>)}
      </View>
      {selected === 'findnumber' && <View style={styles.games}>
        {([50, 70, 100] as const).map((count) => <Pressable key={count} onPress={() => onChange(selected, timer, count)}
          disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: numberRange === count }}
          style={[styles.chip, { borderColor: numberRange === count ? colors.primary : colors.border }]}>
          <Text style={{ color: colors.textSecondary }}>{count} số</Text>
        </Pressable>)}
      </View>}
      {(selected === 'caro' || selected === 'cotuong') && <View style={styles.games}>
        {(selected === 'cotuong' ? [30, 45, 60] : [15, 30, 60]).map((seconds) => <Pressable key={seconds} onPress={() => onChange(selected, seconds, numberRange)}
          disabled={disabled} accessibilityRole="button" accessibilityState={{ selected: timer === seconds }}
          style={[styles.chip, { borderColor: timer === seconds ? colors.primary : colors.border }]}>
          <Text style={{ color: colors.textSecondary }}>{seconds} giây</Text>
        </Pressable>)}
      </View>}
    </>
  );
}

export default function MultiplayerLobbyScreen() {
  const { theme: { colors } } = useTheme();
  const [tab, setTab] = useState<Tab>('online');
  const [name, setName] = useState('Kỳ thủ Việt');
  const [selected, setSelected] = useState<GameType>('coganh');
  const [pin, setPin] = useState('');
  const [address, setAddress] = useState('');
  const [list, setList] = useState<RoomListing[]>();
  const [elo, setElo] = useState<number[]>([]);
  const [room, setRoom] = useState<Room>();
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [timer, setTimer] = useState(30);
  const [numberRange, setNumberRange] = useState<FindNumberRange>(50);
  const roomRef = useRef<Room | undefined>(undefined);
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const pendingJoin = useRef<(() => void) | undefined>(undefined);
  const operation = useRef(false);
  const guestSeenAt = useRef(0);
  const mounted = useRef(false);
  const deviceId = getLocalDeviceId();
  const host = room?.hostId === deviceId;

  function updateRoom(next?: Room) {
    roomRef.current = next;
    if (mounted.current) setRoom(next);
  }

  function closeRoom(notify: boolean) {
    cleanup.current?.();
    cleanup.current = undefined;
    const current = roomRef.current;
    updateRoom();
    if (current && notify) {
      void publishRealtimeMessage(current.pin, {
        type: current.hostId === deviceId ? 'HOST_LEAVE' : 'GUEST_LEAVE',
        senderName: current.hostId === deviceId ? current.hostName : current.guest?.name || 'Khách',
        data: { session: current.session, request: current.guest?.request },
      }, current.endpoint);
    }
  }

  useEffect(() => {
    mounted.current = true;
    void loadUserSettings().then((settings) => {
      if (mounted.current && settings.playerName) setName(settings.playerName.slice(0, 40));
    });
    void Promise.all(gameKeys.map(loadPlayerElo)).then((scores) => {
      if (mounted.current) setElo(scores);
    });
    return () => {
      mounted.current = false;
      pendingJoin.current?.();
      closeRoom(true);
    };
    // The teardown reads the current room via refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function run(label: string, action: () => Promise<void>) {
    if (operation.current) return;
    operation.current = true;
    setBusy(label);
    setError('');
    try {
      await action();
    } catch (cause) {
      if (mounted.current) setError(cause instanceof Error ? cause.message : 'Kết nối bị gián đoạn.');
    } finally {
      operation.current = false;
      if (mounted.current) setBusy('');
    }
  }

  function endpointForTab() {
    if (tab !== 'lan') return undefined;
    const endpoint = parseLanEndpoint(address);
    if (!endpoint) throw new Error('Nhập IP máy chủ LAN, ví dụ 192.168.1.20:8787.');
    return endpoint;
  }

  function enterMatch(current: Room, key: string) {
    if (!current.guest) return;
    const isHost = current.hostId === deviceId;
    registerMatch(key, isHost ? current.guest.id : current.hostId, current.endpoint);
    closeRoom(false);
    router.replace({
      pathname: '/' + current.gameType as `/${GameType}`,
      params: {
        mode: 'pvp_online', pin: current.pin, matchKey: key,
        role: isHost ? 'host' : 'guest', p1Name: current.hostName, p2Name: current.guest.name,
        timer: String(current.timer),
        range: String(current.numberRange),
      },
    });
  }

  function createRoom() {
    void run('Đang mở phòng…', async () => {
      const endpoint = endpointForTab();
      let code = generateRoomPin();
      for (let attempt = 0; await queryRoomExists(code, endpoint); attempt++) {
        if (attempt === 2) throw new Error('Chưa cấp được mã phòng. Vui lòng thử lại.');
        code = generateRoomPin();
      }
      if (!mounted.current) return;
      const current: Room = {
        pin: code, hostId: deviceId, hostName: name, gameType: selected, endpoint,
        occupied: false, session: newNetworkId(), timer, numberRange,
      };
      const stop = subscribeToRoom(code, (msg) => {
        const active = roomRef.current;
        if (!active) return;
        if (msg.type === 'ROOM_LOOKUP' && !endpoint && typeof msg.data?.request === 'string') {
          void publishRealtimeMessage(code, {
            type: 'ROOM_FOUND', senderName: active.hostName,
            data: { request: msg.data.request, target: msg.senderId, session: active.session,
              gameType: active.gameType, occupied: !!active.guest, numberRange: active.numberRange },
          });
          return;
        }
        if (msg.data?.session !== active.session) return;
        if (msg.type === 'GUEST_JOIN' && typeof msg.data.request === 'string') {
          const guest = { id: msg.senderId, name: msg.senderName.slice(0, 40), request: msg.data.request };
          const accepted = !active.guest || (active.guest.id === guest.id && active.guest.request === guest.request);
          const next = accepted ? { ...active, guest, occupied: true } : active;
          if (accepted) {
            guestSeenAt.current = Date.now();
            setError('');
            updateRoom(next);
          }
          void publishRealtimeMessage(code, {
            type: 'JOIN_REPLY', senderName: name,
            data: { session: active.session, target: guest.id, request: guest.request, accepted,
              gameType: next.gameType, turnTimer: next.timer, numberRange: next.numberRange },
          }, endpoint).then((sent) => {
            if (!accepted || roomRef.current !== next) return;
            if (!sent) updateRoom(active);
            else if (!operation.current) void announce(next);
          });
        }
        if (msg.type === 'GUEST_PRESENCE' && active.guest?.id === msg.senderId &&
            active.guest.request === msg.data.request) {
          guestSeenAt.current = Date.now();
        }
        if (msg.type === 'GUEST_LEAVE' && active.guest?.id === msg.senderId &&
            active.guest.request === msg.data.request) {
          const next = { ...active, guest: undefined, occupied: false };
          updateRoom(next);
          setError('Đối thủ đã rời phòng chờ.');
          void announce(next);
        }
      }, endpoint);
      const heartbeat = setInterval(() => {
        const active = roomRef.current;
        if (operation.current || active?.session !== current.session) return;
        if (active.guest && Date.now() - guestSeenAt.current > 45000) {
          const next = { ...active, guest: undefined, occupied: false };
          updateRoom(next);
          void announce(next);
        } else {
          void announce(active);
        }
      }, 15000);
      cleanup.current = () => { stop(); clearInterval(heartbeat); };
      roomRef.current = current;
      const announced = await announce(current);
      if (!announced) {
        if (roomRef.current?.session === current.session) closeRoom(false);
        throw new Error('Không mở được phòng. Kiểm tra kết nối rồi thử lại.');
      }
      const opened = roomRef.current;
      if (mounted.current && opened?.session === current.session) setRoom(opened);
    });
  }

  function joinRoom(code: string) {
    void run('Đang chờ chủ phòng…', async () => {
      if (!/^\d{6}$/.test(code)) throw new Error('Mã phòng gồm 6 chữ số.');
      const endpoint = endpointForTab();
      let listing = await queryRoomExists(code, endpoint);
      if (!listing && !endpoint && mounted.current) listing = await probeOnlineRoom(code);
      if (!listing || !gameKeys.includes(listing.gameType) || !listing.session) {
        throw new Error('Không tìm thấy phòng đang mở. Kiểm tra lại mã và loại kết nối.');
      }
      if (listing.occupied) throw new Error('Phòng đã đủ 2 người.');
      if (!mounted.current) return;
      const request = newNetworkId();
      const guest = { id: deviceId, name, request };
      const hostId = listing.hostId;
      const candidate: Room = { ...listing, endpoint, guest, timer: 30, numberRange: 50 };
      await new Promise<void>((resolve, reject) => {
        let hostSeenAt = Date.now();
        const stop = subscribeToRoom(code, (msg) => {
          if (msg.senderId !== hostId || msg.data?.session !== candidate.session) return;
          if (msg.type === 'JOIN_REPLY' && msg.data.target === deviceId && msg.data.request === request &&
              pendingJoin.current) {
            if (!msg.data.accepted) {
              fail('Phòng đã đủ 2 người.');
              return;
            }
            clearTimeout(timeout);
            pendingJoin.current = undefined;
            hostSeenAt = Date.now();
            const heartbeat = setInterval(() => {
              if (Date.now() - hostSeenAt > 50000) {
                closeRoom(false);
                setError('Đã mất kết nối với chủ phòng.');
                return;
              }
              void publishRealtimeMessage(code, {
                type: 'GUEST_PRESENCE', senderName: name, data: { request, session: candidate.session },
              }, endpoint);
            }, 15000);
            cleanup.current = () => { clearInterval(heartbeat); stop(); };
            updateRoom({ ...candidate, gameType: msg.data.gameType, timer: msg.data.turnTimer,
              numberRange: ([50, 70, 100] as number[]).includes(msg.data.numberRange) ? msg.data.numberRange : 50 });
            resolve();
          } else if (msg.type === 'ROOM_ANNOUNCE') {
            hostSeenAt = Date.now();
            const current = roomRef.current;
            if (current && gameKeys.includes(msg.data.gameType)) {
              const updatedRange = ([50, 70, 100] as number[]).includes(msg.data.numberRange) ? msg.data.numberRange : 50;
              if (current.gameType !== msg.data.gameType || current.timer !== msg.data.turnTimer || current.numberRange !== updatedRange) {
                updateRoom({ ...current, gameType: msg.data.gameType, timer: msg.data.turnTimer, numberRange: updatedRange });
              }
            }
          } else if (msg.type === 'HOST_LEAVE') {
            if (pendingJoin.current) fail('Chủ phòng đã đóng phòng.');
            else {
              closeRoom(false);
              setError('Chủ phòng đã đóng phòng.');
            }
          } else if (msg.type === 'GAME_START' && msg.data.target === deviceId &&
                     msg.data.request === request && roomRef.current && typeof msg.data.key === 'string') {
            const current = roomRef.current;
            if (gameKeys.includes(msg.data.gameType)) {
              enterMatch({ ...current, gameType: msg.data.gameType, timer: msg.data.turnTimer,
                numberRange: ([50, 70, 100] as number[]).includes(msg.data.numberRange) ? msg.data.numberRange : current.numberRange }, msg.data.key);
            }
          }
        }, endpoint);
        function fail(message: string) {
          if (!pendingJoin.current) return;
          pendingJoin.current = undefined;
          clearTimeout(timeout);
          stop();
          void publishRealtimeMessage(code, {
            type: 'GUEST_LEAVE', senderName: name, data: { request, session: candidate.session },
          }, endpoint);
          reject(new Error(message));
        }
        const timeout = setTimeout(() => fail('Chủ phòng chưa phản hồi. Hãy kiểm tra kết nối rồi thử lại.'), 9000);
        pendingJoin.current = () => fail('Đã hủy kết nối.');
        void publishRealtimeMessage(code, {
          type: 'GUEST_JOIN', senderName: name, data: { request, session: candidate.session },
        }, endpoint).then((sent) => {
          if (!sent) fail('Không gửi được yêu cầu vào phòng.');
        });
      });
    });
  }

  function startMatch() {
    void run('Đang bắt đầu…', async () => {
      const current = roomRef.current;
      if (!current?.guest || current.hostId !== deviceId) return;
      const key = newNetworkId();
      const sent = await publishRealtimeMessage(current.pin, {
        type: 'GAME_START', senderName: name,
        data: { session: current.session, target: current.guest.id, request: current.guest.request, key,
          gameType: current.gameType, turnTimer: current.timer, numberRange: current.numberRange },
      }, current.endpoint);
      if (!sent) throw new Error('Không gửi được lệnh bắt đầu. Hãy thử lại.');
      if (mounted.current && roomRef.current?.session === current.session) enterMatch(current, key);
    });
  }

  function changeSettings(gameType: GameType, turnTimer: number, nextRange: FindNumberRange) {
    void run('Đang cập nhật…', async () => {
      const current = roomRef.current;
      if (current?.hostId !== deviceId) return;
      const next = { ...current, gameType, timer: turnTimer, numberRange: nextRange };
      updateRoom(next);
      if (!await announce(next) && roomRef.current?.session === current.session) {
        const latest = roomRef.current;
        updateRoom({ ...latest, gameType: current.gameType, timer: current.timer, numberRange: current.numberRange });
        throw new Error('Không đồng bộ được cài đặt phòng.');
      }
    });
  }

  const panel = [styles.panel, { backgroundColor: colors.surface, borderColor: colors.border }];
  const field = [styles.field, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }];
  const title = [styles.title, { color: colors.text }];
  const body = [styles.body, { color: colors.textSecondary }];
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <Header gameType={room?.gameType} title={room ? 'Phòng chờ' : 'Sảnh chơi chung'} showBack onBack={() => {
        if (room && !busy) closeRoom(true);
        else if (!room) safeGoBack('/');
      }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        {!room && (
          <View style={[styles.tabs, { backgroundColor: colors.surfaceAlt }]} accessibilityRole="tablist">
            {tabs.map((item) => (
              <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === item.id }}
                disabled={!!busy} key={item.id} onPress={() => { setTab(item.id); setError(''); }}
                style={[styles.tab, tab === item.id && { backgroundColor: colors.surface }]}>
                <Ionicons name={item.icon} size={19} color={tab === item.id ? colors.primary : colors.textSecondary} />
                <Text style={{ color: tab === item.id ? colors.text : colors.textSecondary, fontWeight: '700' }}>{item.label}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {!!busy && <View style={styles.row}><ActivityIndicator color={colors.primary} /><Text style={body}>{busy}</Text></View>}
        {!!error && <Text accessibilityLiveRegion="polite" style={[body, { color: colors.danger }]}>{error}</Text>}
        {room ? (
          <>
            <View style={[styles.hero, { backgroundColor: '#123B35' }]}>
              <View style={styles.roomHeroRow}>
                <View style={styles.flex}>
                  <Text style={styles.eyebrow}>{room.endpoint ? 'WI-FI LAN' : 'INTERNET'} · {room.guest ? '2/2' : '1/2'} người</Text>
                  <Text style={styles.heroTitle}>{games[room.gameType]}</Text>
                  <Text style={styles.heroCopy}>{host ? 'Gửi mã này cho bạn của bạn.' : 'Chờ chủ phòng bắt đầu trận.'}</Text>
                </View>
                <GameArtwork gameType={room.gameType} size={76} />
              </View>
              <Text selectable style={styles.code}>{room.pin}</Text>
            </View>
            <View style={panel}>
              <Text style={title}>Người chơi</Text>
              <View style={styles.row}><Ionicons name="person-circle-outline" size={28} color={colors.primary} />
                <Text style={[body, styles.flex]}>{room.hostName} · Chủ phòng</Text></View>
              <View style={styles.row}><Ionicons name="person-add-outline" size={24} color={colors.textSecondary} />
                <Text style={[body, styles.flex]}>{room.guest?.name ?? 'Đang chờ người thứ hai'}</Text></View>
              {(room.gameType === 'caro' || room.gameType === 'cotuong') && <Text style={body}>{room.timer} giây mỗi lượt</Text>}
            </View>
            {host && <View style={panel}>
              <Text style={title}>Trò chơi</Text>
              <GameOptions selected={room.gameType} timer={room.timer} numberRange={room.numberRange} disabled={!!busy}
                onChange={(game, seconds, count) => changeSettings(game, seconds, count)} />
            </View>}
            {host && <LobbyButton label="Bắt đầu trận" icon="play" onPress={startMatch} disabled={!!busy || !room.guest} />}
            <Pressable accessibilityRole="button" onPress={() => closeRoom(true)} disabled={!!busy} style={styles.leave}>
              <Text style={[body, { color: colors.danger }]}>Rời phòng</Text>
            </Pressable>
          </>
        ) : tab === 'rank' ? (
          <View style={panel}>
            <Text style={title}>Điểm Elo của bạn</Text>
            {gameKeys.map((game, index) => <View key={game} style={styles.row}>
              <GameArtwork gameType={game} size={32} />
              <Text style={[body, styles.flex]}>{games[game]}</Text><Text style={title}>{elo[index] ?? '…'}</Text>
            </View>)}
          </View>
        ) : (
          <>
            <View style={[styles.hero, { backgroundColor: '#123B35' }]}>
              <Ionicons name={tab === 'lan' ? 'wifi-outline' : 'people-outline'} size={29} color="#B0EACF" />
              <Text style={styles.heroTitle}>{tab === 'lan' ? 'Cùng một Wi-Fi' : 'Rủ bạn vào trận'}</Text>
              <Text style={styles.heroCopy}>{tab === 'lan' ? 'Dùng chung địa chỉ máy chủ LAN trên cả hai thiết bị.' : 'Tạo phòng rồi gửi mã cho bạn bè để đấu trên hai thiết bị.'}</Text>
            </View>
            {tab === 'lan' && <View style={panel}>
              <Text style={title}>Máy chủ LAN</Text>
              <Text style={body}>Chạy npm run lan:server trên máy tính cùng Wi-Fi và nhập địa chỉ hiện trên máy đó.</Text>
              <TextInput accessibilityLabel="Địa chỉ máy chủ LAN" autoCapitalize="none" autoCorrect={false}
                editable={!busy} value={address} onChangeText={(value) => { setAddress(value); setList(undefined); }}
                placeholder="192.168.1.20:8787" placeholderTextColor={colors.textSecondary} style={field} />
              <LobbyButton label="Tìm phòng LAN" icon="search" disabled={!!busy} onPress={() => void run('Đang tìm phòng…', async () => {
                const endpoint = endpointForTab();
                if (!endpoint) return;
                setList(undefined);
                setList(await listLanRooms(endpoint));
              })} />
              {list?.length === 0 && <Text style={body}>Chưa có phòng LAN nào đang mở.</Text>}
              {list?.map((item) => <View key={item.pin} style={[styles.listItem, { borderColor: colors.border }]}>
                <GameArtwork gameType={item.gameType} size={48} />
                <View style={styles.flex}>
                  <Text style={title}>{games[item.gameType]}</Text>
                  <Text style={body}>{item.hostName} · {item.pin} · {item.occupied ? '2/2' : '1/2'}</Text>
                </View>
                <LobbyButton label="Vào" icon="arrow-forward" onPress={() => joinRoom(item.pin)} disabled={!!busy || item.occupied} />
              </View>)}
            </View>}
            <View style={panel}>
              <Text style={title}>Vào bằng mã</Text>
              <TextInput accessibilityLabel="Mã phòng 6 số" editable={!busy}
                value={pin} onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad" placeholder="000000" placeholderTextColor={colors.textSecondary}
                onSubmitEditing={() => joinRoom(pin)} style={[field, styles.pin]} />
              <LobbyButton label="Vào phòng" icon="enter-outline" onPress={() => joinRoom(pin)} disabled={!!busy || pin.length !== 6} />
            </View>
            <View style={panel}>
              <Text style={title}>Tạo phòng mới</Text>
              <GameOptions selected={selected} timer={timer} numberRange={numberRange} disabled={!!busy}
                onChange={(game, seconds, count) => { setSelected(game); setTimer(seconds); setNumberRange(count); }} />
              <LobbyButton label="Tạo phòng · 2 người" icon="add-circle-outline" onPress={createRoom} disabled={!!busy} />
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 16, paddingBottom: 32, gap: 14 },
  tabs: { flexDirection: 'row', padding: 4, gap: 4, borderRadius: 16 },
  tab: { flex: 1, gap: 4, minHeight: 52, alignItems: 'center', justifyContent: 'center', borderRadius: 12 },
  hero: { borderRadius: 24, padding: 22, gap: 8 },
  heroTitle: { color: '#FFF', fontSize: 30, lineHeight: 36, fontWeight: '900' },
  heroCopy: { color: '#E0F1E8', fontSize: 15, lineHeight: 22 },
  eyebrow: { color: '#B0EACF', fontWeight: '700', letterSpacing: 0.7 },
  code: { color: '#FFF', fontWeight: '900', fontSize: 40, letterSpacing: 5, fontVariant: ['tabular-nums'] },
  panel: { padding: 16, gap: 12, borderWidth: 1, borderRadius: 20 },
  title: { fontSize: 17, fontWeight: '800' },
  body: { fontSize: 14, lineHeight: 20 },
  button: { minHeight: 48, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 8 },
  buttonText: { color: '#FFF', fontSize: 14, fontWeight: '800', flexShrink: 1 },
  dim: { opacity: 0.55 },
  field: { minHeight: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 16 },
  pin: { fontSize: 24, letterSpacing: 6, textAlign: 'center', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  games: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 8, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', borderWidth: 1, borderRadius: 12 },
  listItem: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingTop: 12, borderTopWidth: 1 },
  roomHeroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  flex: { flex: 1 },
  leave: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});










