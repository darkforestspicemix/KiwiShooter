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
    id: 'leech', name: 'Bog Leech', sprite: 'leech', role: 'Predator',
    description: 'Gets around like a spring and thinks like one. Has come for a drink.',
    attacks: 'Climbs out of the bog in packs, hangs on to you, sips your health and slows you down.',
    tip: 'A dodge shakes them all off at once. The Whip sweeps up the rest.',
  },
  {
    id: 'lizard', name: 'Swamp Monitor', sprite: 'lizard', role: 'Predator',
    description: 'The bouncer of the bog. Moves like a door, hits like one too.',
    attacks: 'Waddles up, turns its side to you, and sweeps its tail all the way round: it knocks you flying.',
    tip: 'Stay out of the red circle. It is too heavy to push, but poison darts keep working while you back away.',
  },
  {
    id: 'basilisk', name: 'Bolting Basilisk', sprite: 'basilisk', role: 'Predator',
    description: 'Runs across water because nobody ever told it that it can\'t.',
    attacks: 'Dashes past on its hind legs, bog or no bog, then stops to spit at you.',
    tip: 'Swat the spit away with the Whip, and hit it while it catches its breath.',
  },
  {
    id: 'rattler', name: 'Rattlesnake', sprite: 'rattler', role: 'Predator',
    description: 'Travels with its own drum kit. The solo always ends the same way.',
    attacks: 'Winds up to you, coils, rattles, and strikes in a straight line, very fast.',
    tip: 'Rattling stops? Step aside! Stretched out, it needs a while to gather itself up again.',
  },
  {
    id: 'viper', name: 'Sand Viper', sprite: 'viper', role: 'Predator',
    description: 'Has sand everywhere, and has stopped complaining about it.',
    attacks: 'Follows you as a bump in the sand and bursts out under your feet.',
    tip: 'Keep moving when a red circle shows. The Sand Blaster blows it out of the ground, belly up.',
  },
  {
    id: 'scorpion', name: 'Emperor Scorpion', sprite: 'scorpion', role: 'Predator',
    description: 'All armour at the front, all opinions at the back.',
    attacks: 'Walks behind its claws, which shrug off most shots, and drives its sting into the red circle.',
    tip: 'Shoot it from the side or from behind, or when its sting is stuck in the ground.',
  },
  {
    id: 'salamander', name: 'Fire Salamander', sprite: 'salamander', role: 'Predator',
    description: 'Never hurries. Has never had to: people get out of its way by themselves.',
    attacks: 'Breathes in until its throat glows, then sweeps a jet of fire after you.',
    tip: 'Run round it: it turns slowly. Fire and lava only tickle it, so let the shots do the work, not the burning.',
  },
  {
    id: 'beetle', name: 'Bombardier Beetle', sprite: 'beetle', role: 'Predator',
    description: 'Mixes its own chemicals. Do not ask with what.',
    attacks: 'Turns its back on you and lets off three boiling puffs. Beaten, it blows up.',
    tip: 'When it shows you its behind, step aside. Then finish it off among its friends: the bang hurts them more than you.',
  },
  {
    id: 'toad', name: 'Mud Toad', sprite: 'toad', role: 'Predator',
    description: 'Nine tenths belly, one tenth tongue. Uses both.',
    attacks: 'From afar it shoots out its tongue and drags you in. From close by it jumps and lands on you.',
    tip: 'Puffed-up cheeks mean tongue: step sideways. After a belly flop it lies flat for a while.',
  },
  {
    id: 'dartfrog', name: 'Dart Frog', sprite: 'dartfrog', role: 'Predator',
    description: 'Small, bright, and convinced that every geyser was put there for its amusement.',
    attacks: 'Comes in troops, leaps over your shots and lands on your toes. Rides geysers straight at you.',
    tip: 'You can\'t hit it in the air. Wait for the landing, then blow the whole troop away with the Steam Jet.',
  },
  {
    id: 'eel', name: 'Electric Eel', sprite: 'eel', role: 'Predator',
    description: 'Six hundred volts and nobody to tell it to calm down.',
    attacks: 'Dives into one puddle, comes out of another, and sends a shock through everything around it. Your legs go to sleep.',
    tip: 'Keep away from the puddles, and out of the circle. After a shock its battery is flat. Lightning charges it right up.',
  },
  {
    id: 'otter', name: 'Giant Otter', sprite: 'otter', role: 'Predator',
    description: 'As long as a grown-up is tall, and in a splendid mood.',
    attacks: 'Slides past on its belly, bounces off trees, jumps up and throws a stone.',
    tip: 'Jump aside when it crouches. The best moment to hit it is while it stands there looking for its stone.',
  },
  {
    id: 'hare', name: 'Snow Hare', sprite: 'hare', role: 'Predator',
    description: 'Runs faster than it thinks, and it thinks about snowballs.',
    attacks: 'Zigzags about, turns its back and kicks a fan of snowballs that numb your legs. Then it lies down flat in the snow.',
    tip: 'When it shows you its white tail, step aside. The Snow Blower freezes it before it hops off.',
  },
  {
    id: 'tahr', name: 'Tahr', sprite: 'tahr', role: 'Predator',
    description: 'A climber from the Himalayas, with a mane, a rope, and a firm belief that all of this slope is its own.',
    attacks: 'Starts a snowball that grows as it rolls and flattens everyone in the way. Up close it rears up and butts.',
    tip: 'Get other predators between you and the snowball. Or shoot it apart before it is big.',
  },
  {
    id: 'crab', name: 'Shore Crab', sprite: 'crab', role: 'Predator',
    description: 'Never walks straight, never gives anything back.',
    attacks: 'Circles you sideways, raises its claws, dashes in and holds on tight.',
    tip: 'Its shell stops half of every shot. The Pincers or a big blast turn it over, and its belly is soft. If it has you, dodge.',
  },
  {
    id: 'octopus', name: 'Octopus', sprite: 'octopus', role: 'Predator',
    description: 'Eight arms, three hearts, and the colour of whatever it is sitting on.',
    attacks: 'Creeps up unseen and throws ink, which hurts, and leaves a slippery pool. When it is hurt it shoots off in a dark cloud.',
    tip: 'Watch for sand that moves. It has to show its colours before it throws, and that is your moment.',
  },
  {
    id: 'jellyfish', name: 'Jellyfish', sprite: 'jellyfish', role: 'Predator',
    description: 'No brain, no bones, no hurry. The tide brought it, and nobody has told it to stop.',
    attacks: 'Drifts towards you in a group. While it glows, it stings everyone who comes near.',
    tip: 'Shoot them from afar and leave yourself a way out. At high tide they drift faster.',
  },
  {
    id: 'wasp', name: 'Wasp', sprite: 'wasp', role: 'Predator',
    description: 'Came with a cargo of aeroplane parts, eighty years ago, and has been angry ever since.',
    attacks: 'Circles above you with its friends, just out of reach. Then they dive, one after another.',
    tip: 'Shoot the one that stops in the air: it dives next. The Leaf Whirl sweeps up the whole swarm.',
  },
  {
    id: 'weasel', name: 'Weasel', sprite: 'weasel', role: 'Predator',
    description: 'The smallest hunter in the forest, and by far the best dancer.',
    attacks: 'Dances until you don\'t know where to look, then bites three times. Rolls away from shots, and hides in the leaf piles.',
    tip: 'Save your shots for the end of the dance. It can\'t roll away from the Leaf Whirl or the bees.',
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
  {
    id: 'croc', name: 'Old Crocodile', sprite: 'croc', role: 'Boss',
    description: 'Boss of the Swamp. So old that moss grows on it. So patient that you will not notice it until too late.',
    attacks: 'Sinks into the mud and breaches under you; sweeps its tail; snaps two or three times in a row; calls leeches.',
    tip: 'Put a tree between you and its jaws: they get stuck in it, and it takes extra damage. Poison works on it, too.',
  },
  {
    id: 'cobra', name: 'King Cobra', sprite: 'cobra', role: 'Boss',
    description: 'Boss of the Desert. Wears its crown on its neck, and expects you to bow.',
    attacks: 'Fans of venom; three or four strikes in a row at the red circles; rings around you; calls vipers.',
    tip: 'Count the strikes: after the last one its nose is in the sand, and it takes extra damage.',
  },
];
