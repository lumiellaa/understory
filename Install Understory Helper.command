#!/bin/sh
# Lets Understory talk to apps on this Mac: Spotify and Music for the Media player, Discord for the Discord widget.
# It installs three small text files and two settings files, all inside your own Library folder.
# No admin password, nothing runs at startup. Firefox starts the parts you connect and stops them when it quits.
set -e
DIR="$HOME/Library/Application Support/Understory"
HOSTS="$HOME/Library/Application Support/Mozilla/NativeMessagingHosts"
mkdir -p "$DIR" "$HOSTS"

cat > "$DIR/helper.js" <<'HELPER'
// Understory music helper. Talks to Firefox over stdin/stdout and accepts only the commands below.
ObjC.import('AppKit');
const input = $.NSFileHandle.fileHandleWithStandardInput, output = $.NSFileHandle.fileHandleWithStandardOutput;
const SEP = '\u001f';
const APPS = {
  Spotify: {
    id: 'com.spotify.client',
    state: `if player state is stopped then return ""
      set s to "paused"
      if player state is playing then set s to "playing"
      set t to current track
      return s & d & (name of t) & d & (artist of t) & d & (album of t) & d & ((round (player position * 1000)) as text) & d & ((duration of t) as text) & d & (id of t) & d & (artwork url of t)`,
  },
  Music: {
    id: 'com.apple.Music',
    state: `if player state is stopped then return ""
      set s to "paused"
      if player state is playing then set s to "playing"
      set t to current track
      set p to 0
      set l to 0
      set k to ""
      try
        set p to round (player position * 1000)
      end try
      try
        set l to round ((duration of t) * 1000)
      end try
      try
        set k to persistent ID of t
      end try
      return s & d & (name of t) & d & (artist of t) & d & (album of t) & d & (p as text) & d & (l as text) & d & k & d`,
    art: 'return raw data of artwork 1 of current track',
  },
};
const DO = { toggle: 'playpause', next: 'next track', prev: 'previous track' };
const wrap = (app, body) => `set d to character id 31\ntell application id "${APPS[app].id}"\n${body}\nend tell`;

const scripts = {};
function tell(app, body, keep) {
  const source = wrap(app, body), script = scripts[source] || $.NSAppleScript.alloc.initWithSource(source), err = Ref();
  if (keep) scripts[source] = script;
  const result = script.executeAndReturnError(err);
  if (result.isNil()) { const info = ObjC.deepUnwrap(err[0]) || {}, e = new Error(String(info.NSAppleScriptErrorMessage || 'failed')); e.code = info.NSAppleScriptErrorNumber; throw e; }
  return result;
}
function running(app) { const l = $.NSRunningApplication.runningApplicationsWithBundleIdentifier(APPS[app].id); return l.count > 0 ? l.objectAtIndex(0) : null; }

// Firefox accepts messages up to 1 MB, so covers are shrunk first.
function shrink(data) {
  const image = $.NSImage.alloc.initWithData(data); if (image.isNil()) return '';
  const N = 320, rep = $.NSBitmapImageRep.alloc.initWithBitmapDataPlanesPixelsWidePixelsHighBitsPerSampleSamplesPerPixelHasAlphaIsPlanarColorSpaceNameBytesPerRowBitsPerPixel(null, N, N, 8, 4, true, false, $.NSDeviceRGBColorSpace, 0, 0);
  $.NSGraphicsContext.saveGraphicsState; $.NSGraphicsContext.setCurrentContext($.NSGraphicsContext.graphicsContextWithBitmapImageRep(rep));
  image.drawInRectFromRectOperationFraction($.NSMakeRect(0, 0, N, N), $.NSZeroRect, 2, 1); $.NSGraphicsContext.restoreGraphicsState;
  const jpeg = rep.representationUsingTypeProperties(3, $.NSDictionary.dictionary);
  return jpeg.isNil() ? '' : 'data:image/jpeg;base64,' + ObjC.unwrap(jpeg.base64EncodedStringWithOptions(0));
}

function player(app, have) {
  if (!running(app)) return null;
  try {
    const text = ObjC.unwrap(tell(app, APPS[app].state, true).stringValue); if (!text) return null;
    const [state, title, artist, album, pos, len, key, url] = text.split(SEP), tag = key || title + artist, out = { app, title, artist, album, playing: state === 'playing', pos: Number(pos) / 1000, len: Number(len) / 1000, key: tag };
    if (have !== tag) { out.art = /^https:/.test(url || '') ? url : ''; if (APPS[app].art) try { out.art = shrink(tell(app, APPS[app].art, true).data); } catch (e) { /* this track has no cover */ } }
    return out;
  } catch (e) { return e.code === -1743 ? { app, denied: true } : null; }
}
function handle(m) {
  const app = Object.prototype.hasOwnProperty.call(APPS, m.app) ? m.app : null;
  if (m.cmd === 'list') return { players: Object.keys(APPS).map(a => player(a, (m.have || {})[a])).filter(Boolean) };
  if (!app || !running(app)) return {};
  if (m.cmd === 'show') running(app).activateWithOptions(3);
  else if (m.cmd === 'seek') tell(app, `set player position to ${Math.max(0, Math.min(86400, Math.round(Number(m.arg) || 0)))}`);
  else if (Object.prototype.hasOwnProperty.call(DO, m.cmd)) tell(app, DO[m.cmd], true);
  return {};
}

const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function read(n) { const d = input.readDataOfLength(n); return d.length < n ? null : d; }
function size() {
  const d = read(4); if (!d) return 0; const s = ObjC.unwrap(d.base64EncodedStringWithOptions(0)), v = [...s].map(c => Math.max(0, CODE.indexOf(c)));
  const b = [v[0] << 2 | v[1] >> 4, (v[1] & 15) << 4 | v[2] >> 2, (v[2] & 3) << 6 | v[3], v[4] << 2 | v[5] >> 4]; return b[0] + b[1] * 256 + b[2] * 65536 + b[3] * 16777216;
}
function head(n) { const b = [n & 255, n >> 8 & 255, n >> 16 & 255, n >>> 24]; return CODE[b[0] >> 2] + CODE[(b[0] & 3) << 4 | b[1] >> 4] + CODE[(b[1] & 15) << 2 | b[2] >> 6] + CODE[b[2] & 63] + CODE[b[3] >> 2] + CODE[(b[3] & 3) << 4] + '=='; }
function write(o) { const d = $(JSON.stringify(o)).dataUsingEncoding($.NSUTF8StringEncoding); output.writeData($.NSData.alloc.initWithBase64EncodedStringOptions(head(Number(d.length)), 0)); output.writeData(d); }

for (;;) {
  const n = size(); if (n <= 0 || n > 65536) break; // Firefox closed the connection
  const d = read(n); if (!d) break;
  let m = {}, reply = {};
  try { m = JSON.parse(ObjC.unwrap($.NSString.alloc.initWithDataEncoding(d, $.NSUTF8StringEncoding))); reply = handle(m); } catch (e) { reply = { error: String(e.message || e) }; }
  write({ ...reply, id: m.id });
}
HELPER

cat > "$DIR/helper" <<'RUN'
#!/bin/sh
exec /usr/bin/osascript -l JavaScript "$(dirname "$0")/helper.js"
RUN
chmod 755 "$DIR/helper"

cat > "$DIR/discord" <<'DISCORD'
#!/usr/bin/perl
# Understory Discord bridge. Passes a short list of read requests from Firefox to the Discord
# app on this Mac and returns the answers. It cannot send messages or change anything;
# the only action is opening a channel in Discord when you click it.
use strict; use warnings;
use IO::Socket::UNIX; use IO::Select; use JSON::PP;
binmode STDIN; binmode STDOUT; $| = 1; $SIG{PIPE} = 'IGNORE';

my %OK = map { $_ => 1 } qw(AUTHORIZE AUTHENTICATE GET_GUILDS GET_CHANNELS GET_CHANNEL GET_SELECTED_VOICE_CHANNEL SUBSCRIBE UNSUBSCRIBE SELECT_TEXT_CHANNEL);
my $json = JSON::PP->new->utf8; my $sock; my $sel = IO::Select->new(\*STDIN); my ($in, $net) = ('', '');

sub tell_firefox { my $s = shift; return if length($s) > 1_000_000; print pack('V', length $s) . $s; }
sub to_discord { my ($op, $s) = @_; return unless $sock; my $d = pack('VV', $op, length $s) . $s; while (length $d) { my $n = syswrite($sock, $d); return drop() unless defined $n; substr($d, 0, $n) = ''; } }
sub drop { return unless $sock; $sel->remove($sock); close $sock; undef $sock; $net = ''; tell_firefox('{"gone":true}'); }
sub connect_discord {
  my $id = shift; drop() if $sock; my $own = `/usr/bin/getconf DARWIN_USER_TEMP_DIR`; chomp $own;
  for my $dir (grep { defined && length } $ENV{XDG_RUNTIME_DIR}, $ENV{TMPDIR}, $own) { for my $n (0 .. 9) {
    my $path = "$dir/discord-ipc-$n"; next unless -S $path; $sock = IO::Socket::UNIX->new(Peer => $path) or next;
    $sel->add($sock); to_discord(0, $json->encode({ v => 1, client_id => "$id" })); return;
  } }
  tell_firefox('{"nodiscord":true}');
}

while (1) {
  for my $fh ($sel->can_read) {
    if ($sock && $fh == $sock) {
      my $n = sysread($sock, $net, 65536, length $net); if (!$n) { drop(); next; }
      while (length $net >= 8) {
        my ($op, $len) = unpack('VV', $net); last if length $net < 8 + $len; my $body = substr($net, 8, $len); substr($net, 0, 8 + $len) = '';
        if ($op == 3) { to_discord(4, $body); } elsif ($op == 1) { tell_firefox(qq({"frame":$body})); } elsif ($op == 2) { tell_firefox(qq({"closed":$body})); drop(); last; }
      }
    } elsif ($fh == \*STDIN) {
      my $n = sysread(STDIN, $in, 65536, length $in); exit 0 unless $n; # Firefox closed the connection
      while (length $in >= 4) {
        my $len = unpack('V', $in); exit 1 if $len > 1_000_000; last if length $in < 4 + $len; my $m = eval { $json->decode(substr($in, 4, $len)) }; substr($in, 0, 4 + $len) = ''; next unless ref $m eq 'HASH';
        if (defined $m->{open}) { connect_discord($m->{open}) if $m->{open} =~ /\A\d{15,22}\z/; next; }
        my $c = $m->{send}; next unless ref $c eq 'HASH' && defined $c->{cmd} && !ref $c->{cmd} && $OK{$c->{cmd}};
        to_discord(1, $json->encode($c)); system('/usr/bin/open', '-b', 'com.hnc.Discord') if $c->{cmd} eq 'SELECT_TEXT_CHANNEL' && $sock && !$ENV{UNDERSTORY_QUIET};
      }
    }
  }
}
DISCORD
chmod 755 "$DIR/discord"

cat > "$HOSTS/understory_discord.json" <<JSON
{
  "name": "understory_discord",
  "description": "Understory Discord bridge",
  "path": "$DIR/discord",
  "type": "stdio",
  "allowed_extensions": ["understory@local.rice"]
}
JSON

cat > "$HOSTS/understory.json" <<JSON
{
  "name": "understory",
  "description": "Understory music helper",
  "path": "$DIR/helper",
  "type": "stdio",
  "allowed_extensions": ["understory@local.rice"]
}
JSON

echo ""
echo "Done. The Understory helper is installed for $(id -un)."
echo "Go back to Firefox and press Connect in the Media player or Discord tile."
echo "You can close this window."
