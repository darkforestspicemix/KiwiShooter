import type { CharacterId } from '../view3d/characters';

/** What the gallery says about each character. Stats and first appearance come from the game config. */
export interface GalleryEntry {
  id: CharacterId;
  name: string;
  /** 2D texture key. */
  sprite: string;
  role: 'Hero' | 'Predator' | 'Boss';
  description: string;
  /** How it fights, in a line or two. */
  attacks: string;
  tip: string;
}

export const GALLERY: GalleryEntry[] = [
  {
    id: 'kiwi', name: 'Kiwi', sprite: 'kiwi', role: 'Hero',
    description: 'A flightless bird with a long beak, defending the bush from introduced predators.',
    attacks: 'Main weapon (changes per map), Kauri Scatter and Moa Egg Mortar (some maps swap these, too); dodge dash and the Kiwi Call shockwave.',
    tip: 'Keep moving. Every predator that attacks shows a "!" first.',
  },
  {
    id: 'rat', name: 'Rat', sprite: 'rat', role: 'Predator',
    description: 'Fast, weak and never alone. Rats come in packs that grow every wave.',
    attacks: 'Bites on contact.',
    tip: 'Mortar the pack while it bunches up.',
  },
  {
    id: 'cat', name: 'Cat', sprite: 'cat', role: 'Predator',
    description: 'Stalks quietly, then crouches and pounces where you were standing.',
    attacks: 'Pounce after a short crouch ("!"); hits harder than a bite.',
    tip: 'Sidestep while it crouches.',
  },
  {
    id: 'possum', name: 'Possum', sprite: 'possum', role: 'Predator',
    description: 'Keeps its distance, strafes and throws pebbles.',
    attacks: 'Pebble throws from range after rearing up.',
    tip: 'Trees, rocks and logs block its throws. Close in from cover.',
  },
  {
    id: 'dog', name: 'Dog', sprite: 'dog', role: 'Predator',
    description: 'Big, tough and hard to push. Charges in a straight line.',
    attacks: 'Long charge after a "!" wind-up.',
    tip: 'Put a tree between you: it hits the tree and is dazed.',
  },
  {
    id: 'stoat', name: 'Stoat', sprite: 'stoat', role: 'Predator',
    description: 'Quick and slippery: weaves side to side on the way in, in packs.',
    attacks: 'Bites on contact.',
    tip: 'Lead your shots, or let them close in and use the Scatter.',
  },
  {
    id: 'hedgehog', name: 'Hedgehog', sprite: 'hedgehog', role: 'Predator',
    description: 'Slow and spiny. Curls into a ball when hit and takes half damage while curled.',
    attacks: 'Spiny contact.',
    tip: 'Keep shooting through the curl, or use the Mortar.',
  },
  {
    id: 'skitter', name: 'Skitter', sprite: 'skitter', role: 'Predator',
    description: 'A jumping spider that came ashore from a wrecked smuggler\'s ship. Brave in the dark, in a crowd. Not so brave in the light.',
    attacks: 'Hops at you in big packs and nips. Waits at the edge of the light until it dares to rush in.',
    tip: 'Fight beside the glowing mushrooms, and let the Echo bounce through the crowd.',
  },
  {
    id: 'spider', name: 'Ambush Spider', sprite: 'spider', role: 'Predator',
    description: 'Hangs from the ceiling and thinks itself very clever. Hates loud noises.',
    attacks: 'Drops onto the red circle; spits webs that slow you down; climbs back up when you are not looking.',
    tip: 'Watch for its shadow. The Echo and the Kiwi Call shake it down, dizzy. A dodge tears you out of a web.',
  },
  {
    id: 'centipede', name: 'Centipede', sprite: 'centipede', role: 'Predator',
    description: 'All legs, no brakes. Each half is convinced that it is the front.',
    attacks: 'Runs rings around you, then lunges after a "!". Shot in the middle, it becomes two, and the shorter, the faster.',
    tip: 'Work from the tail to the head, or lure it to a Lantern.',
  },
  {
    id: 'boar', name: 'Wild Boar', sprite: 'boar', role: 'Boss',
    description: 'Boss of the Native Bush. Immovable, bristly and short-tempered.',
    attacks: 'Charge; stomp (red circle); squeals for rats. Enraged below 40% health.',
    tip: 'Make it charge into a tree: it is stunned and takes 1.5× damage.',
  },
  {
    id: 'matriarch', name: 'Stoat Warlord', sprite: 'matriarch', role: 'Boss',
    description: 'Boss of the Winter Alps: chief of the gang that robs kiwi nests. Tunnels under the snow and calls in its raiders.',
    attacks: 'Burrow and erupt (red ring); triple lunge; calls stoats. Enraged below 40% health.',
    tip: 'Step out of the ring, then hit it while it is dazed after bursting out (1.5× damage).',
  },
  {
    id: 'stag', name: 'Stag', sprite: 'stag', role: 'Boss',
    description: 'Boss of the Autumn Forest. Proud, loud, and sure that every tree will step aside.',
    attacks: 'Two or three runs in a row, antlers first; fans of razor leaves; bellows for rats, who hide in the leaf piles.',
    tip: 'Stand in front of a tree. With its antlers stuck in the trunk it takes 1.5× damage.',
  },
  {
    id: 'whitepossum', name: 'White Possum', sprite: 'whitepossum', role: 'Boss',
    description: 'Boss of the Glow-worm Caves. It has lived in the dark so long that mushrooms grow on its back.',
    attacks: 'Climbs to the ceiling, knocks stones loose and drops on you; rings of spores; a screech that calls possums and shrinks your light.',
    tip: 'Watch its shadow on the floor and keep moving. When it drops, it lands dizzy and takes 1.5× damage.',
  },
  {
    id: 'goat', name: 'Goat', sprite: 'goat', role: 'Boss',
    description: 'Boss of the Volcano. Lava only tickles it, and its horns never cooled down.',
    attacks: 'Rams in a straight line; leaps onto the red circle; stamps until rocks fall from the sky.',
    tip: 'Make it ram a rock: it is stunned and takes 1.5× damage. It is short of breath after every leap, too.',
  },
  {
    id: 'ferret', name: 'The Ferret', sprite: 'ferret', role: 'Boss',
    description: 'Boss of the Geyser Fields. Knows every pipe under the ground and has never once walked when it could be fired out of something.',
    attacks: 'Dives into one geyser and shoots out of another; zigzag dashes; "Dook dook!" brings rats.',
    tip: 'When several geysers bubble at once, it is in one of them. It lands on its nose and takes 1.5× damage. A geyser going off beneath it does the same.',
  },
  {
    id: 'wallaby', name: 'Furious Wallaby', sprite: 'wallaby', role: 'Boss',
    description: 'Boss of the Stormy Fiord. Somebody woke it up, and it blames everyone.',
    attacks: 'Three great hops onto red circles; stomps out rings of water; drums until lightning comes.',
    tip: 'Slip through the gaps in the rings, then hit it while it catches its breath (1.5× damage). Lightning hurts it, too.',
  },
  {
    id: 'bighog', name: 'Giant Hedgehog', sprite: 'bighog', role: 'Boss',
    description: 'Boss of the Coast. Its spines take most of the sting out of shots to the face.',
    attacks: 'Rolls at you bouncing off rocks; fires a ring of quills; calls hedgehogs.',
    tip: 'Hit it from the side or behind, or while it is dizzy after a roll (1.6× damage).',
  },
];
