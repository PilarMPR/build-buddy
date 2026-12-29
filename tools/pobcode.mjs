// Makes Path of Building codes for the checks, in the format its public source writes. No real player's build is in here.
import { Rules } from '../js/engine/rules.js';

export async function pack(xml) {
  const zip = new Blob([xml]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(zip).arrayBuffer());
  let s = '';
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_');
}
const out = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// Choices on a passive: an attribute, or one of its named versions
const named = (b, G) =>
  Object.entries(b.opt)
    .map(([x, k]) => [x, G.node.get(+x)?.o?.[k]?.[2]])
    .filter((x) => x[1])
    .map(([x, id]) => `<VariantOverride nodeId="${x}" effectId="${id}"/>`)
    .join('');
const nodes = (b, k) =>
  Object.keys(b.opt)
    .filter((x) => b.opt[x] === k)
    .join(',');

export const ITEMS = {
  sword: `Rarity: RARE
Test Bite
Shortsword
Unique ID: 40f9711d5bd7ad2b
Crafted: true
Prefix: {range:0.5}LocalAddedPhysicalDamage1
Suffix: None
Item Level: 40
Quality: 20
Sockets: S
Rune: None
LevelReq: 5
Implicits: 0
{range:0.5}Adds (4-6) to (9-11) Physical Damage
{range:0}(50-60)% increased Physical Damage
{tags:attack,speed}10% increased Attack Speed
{fractured}+12 to Dexterity`,
  ring: `Rarity: RARE
Test Loop
Amethyst Ring
Item Level: 70
Implicits: 1
{tags:chaos}{range:1}+(7-13)% to Chaos Resistance
{range:0.5}+(10-20) to maximum Life
{crafted}+25% to Fire Resistance
{disabled}+99 to Strength
Corrupted`,
  helmet: `Rarity: MAGIC
Sturdy Shabby Hood of the Fox
Evasion: 44
Quality: 10
LevelReq: 1
Implicits: 0
30% increased Evasion Rating
+8 to Dexterity`,
  unique: `Rarity: UNIQUE
Byrnabas
Wide Belt
Variant: Lightning
Variant: Cold
Selected Variant: 2
Implicits: 0
{variant:2}{range:0.5}+(30-40)% to Cold Resistance`,
  amulet: `Rarity: RARE
Test Charm <img src=x onerror=window.hacked=1>
Crimson Amulet
CatalystQuality: 20
Implicits: 2
{enchant}Allocates Efficient Killing
{range:0}(2-4) Life Regeneration per second
+14 to Intelligence`,
  odd: `Rarity: RARE
Odd Thing
Baseless Item
Implicits: 0
+1 to Strength`,
};
// `b` gives the class, level, passives and skills. The items are the ones above
export const xmlOf = (b, more = {}) => `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
	<Build level="${b.level}" className="${b.cls}" ascendClassName="${b.sub || 'None'}" mainSocketGroup="${more.main || 1}" viewMode="TREE">
		${Object.entries(more.stats || {})
      .map(([k, v]) => `<PlayerStat stat="${k}" value="${v}"/>`)
      .join('')}
	</Build>
	${more.config || ''}
	<Tree activeSpec="2">
		<Spec title="Old" treeVersion="0_1" nodes="1,2,3"><URL>https://x</URL></Spec>
		<Spec title="Now" treeVersion="1_0" classInternalId="1" nodes="${[...b.tree, ...(more.nodes || [])].join(',')}">
			<URL>
				https://www.pathofexile.com/passive-skill-tree/
			</URL>
			${more.set2 ? `<WeaponSet2 nodes="${more.set2.join(',')}"/>` : ''}
			<Sockets>${(more.sockets || []).map((x) => `<Socket nodeId="${x}" itemId="2"/>`).join('')}</Sockets>
			<Overrides><AttributeOverride strNodes="${nodes(b, 0)}" dexNodes="${nodes(b, 1)}" intNodes="${nodes(b, 2)}"/>${named(b, Rules.G)}${more.picks || ''}</Overrides>
		</Spec>
	</Tree>
	<Notes>
^xFF0000Red ^7and white &amp; &lt;b&gt;
</Notes>
	<Skills activeSkillSet="1" sortGemsByDPS="true">
		<SkillSet id="2" title="Other"><Skill enabled="true"><Gem nameSpec="Fireball" level="1" enabled="true"/></Skill></SkillSet>
		<SkillSet id="1">
			${b.skills
        .map(
          (s) =>
            `<Skill enabled="true" slot="" set1="${!s.w || s.w === 1}" set2="${!s.w || s.w === 2}" set3="${!s.w || s.w === 3}" mainActiveSkill="1">${[
              s.n,
              ...s.sup,
            ]
              .map((n, i) => `<Gem nameSpec="${out(n)}" level="${i ? 1 : s.l}" quality="0" enabled="true" count="${i ? 1 : s.q}"/>`)
              .join('')}</Skill>`,
        )
        .join('')}
			${more.skills || ''}
			<Skill enabled="false"><Gem nameSpec="Fireball" level="3" enabled="true"/></Skill>
			<Skill enabled="true" source="Item:4:Test"><Gem nameSpec="Storm Caster" level="3" enabled="true"/></Skill>
			<Skill enabled="true" removed="true"><Gem nameSpec="Fireball" level="3" enabled="true"/></Skill>
			<Skill enabled="true"><Gem nameSpec="Unheard Of" level="3" enabled="true"/></Skill>
		</SkillSet>
	</Skills>
	<Items activeItemSet="1">
		${Object.values(ITEMS)
      .map((t, i) => `<Item id="${i + 1}">${out(t)}<ModRange id="1" range="0.5"/></Item>`)
      .join('')}
		<ItemSet id="1" useSecondWeaponSet="false"><Slot name="Weapon 1" itemId="1"/><Slot name="Weapon 1 Swap" itemId="1"/><Slot name="Ring 1" itemId="2"/><Slot name="Helmet" itemId="3"/><Slot name="Belt" itemId="4"/><Slot name="Amulet" itemId="5"/><Slot name="Gloves" itemId="6"/><Slot name="Ring 3" itemId="2"/><Slot name="Boots" itemId="0"/></ItemSet>
	</Items>
	<Config activeConfigSet="1"><ConfigSet id="1"/></Config>
</PathOfBuilding2>`;

// A build made to be as slow as possible: 40 skills, a full tree, and every item full of made-up stats.
// It stands alone, because the browser check also runs it inside the page
export function heavy(R) {
  const G = R.G;
  const b = { name: 'Heavy', cls: 'Warrior', sub: 'Titan', level: 100, quest: true, tree: [], opt: {}, gear: {} };
  for (const n of G.node.values()) if (!n.a && n.t === 'big' && b.tree.length < 390) R.take(b, n.i, 0);
  b.skills = G.gems
    .filter((g) => !g.s && !g.sp)
    .filter((_, i) => i % 9 === 0)
    .slice(0, 40)
    .map((g) => ({
      n: g.n,
      l: 40,
      q: 50,
      k: 5,
      sup: G.gems
        .filter((u) => u.s && R.works(u, g))
        .slice(0, 5)
        .map((u) => u.n),
    }));
  const stats = Array.from({ length: 14 }, (_, i) => ({ x: Array(60).fill('+1 to').join(' / '), p: 2, g: 'own ' + i }));
  for (const s of R.SLOTS) {
    const x = G.bases.find((z) => s.types.includes(z.t));
    b.gear[s.id] = { k: 'r', n: `${x.t}|${x.n}`, t: 'Heavy', b: 1, m: stats, h: stats };
  }
  b.bag = Array(60).fill({ k: 'item', it: b.gear.ring1 });
  return b;
}
