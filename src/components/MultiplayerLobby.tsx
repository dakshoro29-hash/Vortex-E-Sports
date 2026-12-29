import {useState} from 'react';
import {Plus, RefreshCw, Users} from 'lucide-react';
import {GAME_CATALOG, getGameGuide} from '../lib/gameCatalog';
import type {GameId} from '../shared/gameLogic';
import type {RoomSummary} from '../shared/protocol';
import type {ConnectionState} from '../hooks/useMultiplayer';

interface MultiplayerLobbyProps {
  connectionState: ConnectionState;
  onlineCount: number;
  rooms: RoomSummary[];
  playerName: string;
  errorMessage: string | null;
  onUpdateName: (name: string) => void;
  onCreateRoom: (gameId: GameId, name: string, isPrivate: boolean) => void;
  onJoinRoom: (code: string, asSpectator?: boolean) => void;
  onQuickMatch: (gameId: GameId) => void;
  onRefresh: () => void;
  onPlaySolo: (gameId: GameId) => void;
}

export function MultiplayerLobby({
  connectionState,
  onlineCount,
  rooms,
  playerName,
  errorMessage,
  onUpdateName,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onRefresh,
  onPlaySolo,
}: MultiplayerLobbyProps) {
  const [nameDraft, setNameDraft] = useState(playerName);
  const [roomGameId, setRoomGameId] = useState<GameId>('connect4');
  const [roomName, setRoomName] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [filterGame, setFilterGame] = useState<GameId | 'all'>('all');

  const handleNameSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateName(nameDraft.trim() || 'Player');
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateRoom(roomGameId, roomName.trim(), isPrivate);
    setRoomName('');
  };

  const handleJoinCode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    onJoinRoom(joinCode.trim().toUpperCase(), false);
  };

  const visibleRooms =
    filterGame === 'all' ? rooms : rooms.filter((r) => r.gameId === filterGame);

  const connectionLabel =
    connectionState === 'connected'
      ? `Connected · ${onlineCount} online`
      : connectionState === 'connecting'
        ? 'Connecting to game server...'
        : 'Reconnecting...';

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 space-y-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-line">
        <div className="max-w-2xl">
          <p className="text-xs font-medium text-ink-muted mb-2 flex items-center gap-2">
            <span
              className={`w-2 h-2 rounded-full ${
                connectionState === 'connected'
                  ? 'bg-emerald-brand'
                  : connectionState === 'connecting'
                    ? 'bg-amber-500'
                    : 'bg-accent'
              }`}
              aria-hidden="true"
            />
            <span className="tabular-nums">{connectionLabel}</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
            Play live with other people
          </h1>
          <p className="text-base text-ink-muted mt-3 leading-relaxed">
            Create a public or private table, join an open room, or send your room code directly to a friend for real-time matches with in-room chat.
          </p>
        </div>

        <form onSubmit={handleNameSave} className="flex items-end gap-2 shrink-0">
          <div>
            <label htmlFor="player-name" className="block text-xs font-medium text-ink-muted mb-1">
              Your Display Name
            </label>
            <input
              id="player-name"
              type="text"
              value={nameDraft}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => onUpdateName(nameDraft.trim() || 'Player')}
              placeholder="Enter nickname"
              maxLength={20}
              className="w-44 px-3 py-2 text-sm bg-surface border border-line rounded-lg text-ink"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-2 text-sm font-medium rounded-lg border border-line bg-surface hover:bg-surface-muted text-ink cursor-pointer"
          >
            Save
          </button>
        </form>
      </div>

      {errorMessage && (
        <div className="px-4 py-3 rounded-lg bg-accent/10 border border-accent/30 text-sm text-accent">
          {errorMessage}
        </div>
      )}

      {/* Create & Join Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-7 bg-surface border border-line rounded-xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-xl font-semibold text-ink">Host a New Table</h2>
            <Plus className="w-4 h-4 text-ink-subtle" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="room-game" className="block text-xs font-medium text-ink-muted mb-1.5">
                Game
              </label>
              <select
                id="room-game"
                value={roomGameId}
                onChange={(e) => setRoomGameId(e.target.value as GameId)}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-transparent focus:border-accent focus:bg-surface rounded-lg text-ink"
              >
                {GAME_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>{g.title}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="room-name" className="block text-xs font-medium text-ink-muted mb-1.5">
                Table Name (optional)
              </label>
              <input
                id="room-name"
                type="text"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
                placeholder={`${playerName || 'Player'}'s Table`}
                maxLength={36}
                className="w-full px-3 py-2 text-sm bg-surface-muted border border-transparent focus:border-accent focus:bg-surface rounded-lg text-ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
            <label className="flex items-center gap-2 text-sm text-ink-muted cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isPrivate}
                onChange={(e) => setIsPrivate(e.target.checked)}
                className="rounded border-line accent-accent"
              />
              <span>Private room (join by code or invite link only)</span>
            </label>
            <button
              type="submit"
              disabled={connectionState !== 'connected'}
              className="px-5 py-2.5 rounded-lg bg-accent hover:bg-accent-hover disabled:opacity-50 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
            >
              Create Room
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 bg-surface border border-line rounded-xl p-6 flex flex-col justify-between gap-6">
          <form onSubmit={handleJoinCode} className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-ink">Join with a Code</h2>
            <p className="text-sm text-ink-muted">
              Have a 6-character code from a friend? Enter it below to sit straight at their table.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ABC123"
                maxLength={8}
                aria-label="Room code"
                className="flex-1 min-w-0 px-3 py-2 text-sm font-mono uppercase bg-surface-muted border border-transparent focus:border-accent focus:bg-surface rounded-lg text-ink"
              />
              <button
                type="submit"
                disabled={connectionState !== 'connected' || !joinCode.trim()}
                className="px-4 py-2 rounded-lg bg-ink hover:bg-ink/90 disabled:opacity-50 text-white text-sm font-medium cursor-pointer shrink-0"
              >
                Join
              </button>
            </div>
          </form>

          <div className="pt-4 border-t border-line">
            <p className="text-xs font-medium text-ink-muted mb-2.5">Quick Match</p>
            <div className="flex flex-wrap gap-1.5">
              {GAME_CATALOG.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  disabled={connectionState !== 'connected'}
                  onClick={() => onQuickMatch(g.id)}
                  className="px-3 py-1.5 rounded-lg border border-line bg-surface hover:bg-surface-muted text-xs font-medium text-ink whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {g.shortTitle}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Live Public Rooms List */}
      <section className="space-y-5 pt-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-semibold text-ink">Open Public Rooms</h2>
            <button
              type="button"
              onClick={onRefresh}
              aria-label="Refresh rooms"
              className="p-1.5 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1 p-1 bg-surface-muted rounded-lg overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setFilterGame('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                filterGame === 'all' ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
              }`}
            >
              All Games
            </button>
            {GAME_CATALOG.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setFilterGame(g.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                  filterGame === g.id ? 'bg-surface text-ink shadow-xs' : 'text-ink-muted'
                }`}
              >
                {g.shortTitle}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-surface border border-line rounded-xl overflow-hidden">
          {visibleRooms.length === 0 ? (
            <div className="px-6 py-14 text-center space-y-3">
              <Users className="w-7 h-7 text-ink-subtle mx-auto" />
              <h3 className="font-display text-lg font-semibold text-ink">
                No public rooms waiting right now
              </h3>
              <p className="text-sm text-ink-muted max-w-md mx-auto">
                Create a table above to wait for another online player, send an invite link to a friend, or sharpen your skills against a bot while you wait.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={connectionState !== 'connected'}
                  onClick={() => onQuickMatch(filterGame === 'all' ? 'connect4' : filterGame)}
                  className="px-4 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-sm font-medium cursor-pointer"
                >
                  Open a Table
                </button>
                <button
                  type="button"
                  onClick={() => onPlaySolo(filterGame === 'all' ? 'connect4' : filterGame)}
                  className="px-4 py-2 rounded-lg border border-line hover:bg-surface-muted text-ink text-sm font-medium cursor-pointer"
                >
                  Play vs Computer
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-line text-xs font-medium text-ink-subtle">
                    <th className="py-3 px-5">Table</th>
                    <th className="py-3 px-5">Game</th>
                    <th className="py-3 px-5">Host</th>
                    <th className="py-3 px-5">Seats</th>
                    <th className="py-3 px-5">Status</th>
                    <th className="py-3 px-5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/80 text-sm">
                  {visibleRooms.map((room) => {
                    const g = getGameGuide(room.gameId);
                    const canJoin = room.status === 'waiting' && room.playerCount < 2;
                    return (
                      <tr key={room.code} className="hover:bg-surface-muted/40 transition-colors">
                        <td className="py-3.5 px-5">
                          <div className="font-medium text-ink">{room.name}</div>
                          <div className="font-mono text-xs text-ink-subtle">{room.code}</div>
                        </td>
                        <td className="py-3.5 px-5 text-ink-muted whitespace-nowrap">{g.title}</td>
                        <td className="py-3.5 px-5 text-ink-muted whitespace-nowrap">{room.hostName}</td>
                        <td className="py-3.5 px-5 font-mono text-xs text-ink tabular-nums whitespace-nowrap">
                          {room.playerCount}/2{room.spectatorCount > 0 ? ` · ${room.spectatorCount} watching` : ''}
                        </td>
                        <td className="py-3.5 px-5 text-xs text-ink-muted whitespace-nowrap">
                          {room.status === 'waiting'
                            ? 'Open seat'
                            : room.status === 'playing'
                              ? 'In progress'
                              : 'Finished'}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => onJoinRoom(room.code, !canJoin)}
                            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                              canJoin
                                ? 'bg-accent hover:bg-accent-hover text-white'
                                : 'border border-line bg-surface hover:bg-surface-muted text-ink'
                            }`}
                          >
                            {canJoin ? 'Join Match' : 'Watch'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
