# Hyperscale

**Build it · Cable it · Keep it up.** A first-person co-op data center tycoon for the family game launcher.
Start in a garage with one rack and grow to a campus of sites linked by fiber. Rack real-looking servers,
patch every cable into numbered switch ports, run power and cooling, bid on contracts against a rival company,
answer the pager when things break, and keep uptime high and the power bill low.

* One saved career the crew keeps coming back to, **up to 8 players**. Only the host can reopen it; the crew joins by invite or from the family lobby.
* Voice for the whole crew, or proximity voice (closer is louder). Launcher sign-in, audio and video settings, invites and leaderboards.
* While nobody plays, the business earns capped idle pay (up to 8 hours at a reduced rate) and a few things may break.

## Packages

| Package | What it is |
| --- | --- |
| `packages/rules` | The rules engine (`src/engine.js`, plain JS, no DOM). One tick = one game second, 600 ticks = one game day. A career is one JSON object, so it saves to disk and travels over the wire as is. `ACTIONS` lists the player actions the server accepts. |
| `packages/server` | Colyseus game server. `CareerRoom` runs one career: the clock, every player action, Finance approvals, positions and pings, chat, autosave every minute, and session results to the launcher. `/api/careers` lists your saves. |
| `packages/client` | The 3D game (three.js). `src/game/game.js` is the world, panels and tablet; `src/net.ts` connects it to the server. Your own actions apply at once and go to the server; snapshots from the server replace the local copy. |
| `packages/launcher-mock` | A stand-in launcher for local development. |

## Gameplay systems

Racks, switches and port-level patching · servers built from parts (load drives watts and heat) · grid, UPS,
generators, A/B PDUs · hot and cold aisles, containment and four cooling tiers · ISPs, uplink tiers, cable and optic
types, ToR / aggregation / spine, firewall tiers and rules · VMs from level 4 · SLA contracts · floor space and
three sites with a service van · licenses (unlock gear with money + XP) · **RFP board** (bid against NimbusCore) ·
**pager tickets** with a response clock · **viral spikes, booked launches and DDoS** · **used-gear market** (sell,
refurb, GPU shortages) · **rooftop solar, battery bank and time-of-day power rates** · **16 achievements** on the
trophy wall.

**Rear cabling and management (v4):** every network jack is on the back of the server (2 per server, 4 on GPU and
storage), each rack takes primary and backup switches facing the hot aisle, link speed is the slowest of
network card (1G to 800G), cable and switch port, and the host picks standby failover or load sharing. A purple 1G
management network (one switch per rack, a core at the NOC wall) gives remote reboot, power, health, diagnose and
remote setup; technicians and Agent Ops skip unmanaged servers. · **Slide-out upgrades:** servers slide out on rails
with a parts menu; drives, PSUs and fans swap live, the rest needs a shutdown; parts come from spares shelves stocked
from dock deliveries. · **Yard and power path:** generators and heat rejection live outside; utility transformer,
switchgear with sized breakers, UPS, overhead busway and tap boxes, once for side A and once for B, with a manual
transfer lever until an automatic transfer switch is bought; chilled-water loop, fuel truck and weather wear.
Old saves are migrated on load (`HS.migrate`) and keep running.

**True 42U racks (v5):** a rack fills by rack unit, not by fixed bays. Servers (1U, 2U or 4U), switches, patch panels
(2U), firewalls (1U to 3U) and a 2U rack UPS go in any slot that fits, as many as fit. Servers stack from the bottom
and network gear from the top, and anything can be moved to any free U. Space, tap-box power, cooling per rack and free
switch ports are the limits.

**Hands-on cabling (v6):** network cables are run by hand at the back of the rack. Aim at a port and press E to pick a
cable up, clip it into the hooks on the rack posts (and the ceiling holders for uplinks), then plug it in. T routes it
for you, R changes the cable type, X steps back one hook. E on a plugged end unplugs just that end, which can hang
loose; holding X takes the whole cable out and refunds what it cost. Fiber needs an SFP module clicked into each port.
Patch panels join each top port to the one under it. Power and management cables plug themselves in. Traffic shows as
balls in each customer's colour (tablet, Network page, turns them off). Phones get buttons for the same actions.
In the engine every network cable is one entry in `rack.wires` (`a` and `b` ends such as `j:<server>:<jack>` or
`s:A:<port>`, `null` for a loose end, `h` for hooks); links, switch ports and uplinks are worked out from it by
`HS.rewire`. Older saves are migrated on load and keep their cables.

## Run it locally

```
npm install
npm run dev        # launcher mock :4000, game server :2567, client :5173
```

Open http://localhost:5173 and sign in with any name (dev sign-in). Open a second browser to play as a crew.

```
npm run build
npm test           # rules engine + game server
```

## Deploy

One container serves the game server and the built client: `deploy/Dockerfile`. Behind the launcher it runs at
`/play/hyperscale/` (see `games/hyperscale` in the Game-Launcher repo). Career saves live in `DATA_DIR/careers`.
Settings and the result contract: [docs/launcher-sync.md](docs/launcher-sync.md).

## Credits

The pictures on most customer logos (`packages/client/src/game/glyphs.js`) come from [game-icons.net](https://game-icons.net) under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), recolored. The first eight customers' logos were drawn for this game.
