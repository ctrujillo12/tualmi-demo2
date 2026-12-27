/**
 * Alt text for product photos, written from what is actually in each frame.
 *
 * Read aloud by screen readers and used by Google Images. The gallery used to
 * number its photos ("Juniper Pant — Birch 1"), which told neither of them
 * anything.
 *
 * ── ADDING A PHOTO ───────────────────────────────────────────────────────
 * Add a line keyed by the file's path under /images-2. Say the angle or pose,
 * the colorway and what the garment is, plus any detail the photo exists to
 * show. One plain phrase, no "photo of", no keyword lists. A photo with no
 * entry falls back to the product name and colorway.
 */
const STUDIO = '/images-2/reedited-photos/Highlights';
const LIFE = '/images-2/lifestyle';
const TOTE = '/images-2/tote/web';
const JH = '/images-2/jackson-hole';

const PHOTO_ALT: Record<string, string> = {
  // ── Juniper Pant, Birch ──
  [`${JH}/jh-146.jpg`]: 'Woman balancing on one leg in cream Birch Juniper flare hiking pants, Jackson Hole peaks behind her',
  [`${STUDIO}/birch-front-1.jpg`]: 'Front view of cream Birch Juniper flare hiking pants with a fold-over waist and cargo pocket',
  [`${STUDIO}/birch-34-1.jpg`]: 'Three-quarter back view of cream Birch Juniper flare hiking pants with hiking shoes',
  [`${STUDIO}/birch-side-1.jpg`]: 'Side view of a woman walking in cream Birch Juniper flare hiking pants, cargo pocket on the thigh',
  [`${STUDIO}/birch-back-1.jpg`]: 'Back view of cream Birch Juniper flare hiking pants',
  [`${STUDIO}/birch-detail-2.jpg`]: 'Close-up of the fold-over waistband and cargo pocket on the Birch Juniper hiking pants',
  [`${STUDIO}/birch-detail-4.jpg`]: 'Close-up of the flap cargo pocket and woven Tualmi label on the Birch Juniper hiking pants',
  [`${STUDIO}/birch-detail-5.jpg`]: 'Close-up of the flared hem of the Birch Juniper hiking pants over a hiking shoe',
  [`${STUDIO}/birch-fun-8.jpg`]: 'Smiling woman bending backward to show the stretch of the Birch Juniper hiking pants',

  // ── Juniper Pant, Olive ──
  [`${JH}/jh-113.jpg`]: 'Woman walking across a mountain road in olive green Juniper flare hiking pants',
  [`${STUDIO}/olive-front-1.jpg`]: 'Front view of olive green Juniper flare hiking pants with a fold-over waist',
  [`${STUDIO}/olive-34-1.jpg`]: 'Three-quarter view of olive green Juniper flare hiking pants with a cargo pocket',
  [`${STUDIO}/olive-back-1.jpg`]: 'Back view of a woman looking over her shoulder in olive green Juniper flare hiking pants',
  [`${STUDIO}/olive-back-2.jpg`]: 'Waist-down back view of olive green Juniper hiking pants, showing the fold-over waist and flared legs',
  [`${STUDIO}/olive-detail-1.jpg`]: 'Close-up of the fold-over waistband and cargo pocket on the olive Juniper hiking pants',
  [`${STUDIO}/olive-detail-5.jpg`]: 'Close-up of the cargo pocket stitching and woven Tualmi label on the olive Juniper hiking pants',
  [`${STUDIO}/olive-fun-1.jpg`]: 'Woman kneeling to adjust the cinched hem of her olive green Juniper hiking pants over a hiking boot',
  [`${STUDIO}/olive-fun-2.jpg`]: 'Olive green Juniper hiking pants and hiking shoes on a woman lying back with her knees bent',

  // ── Sierra Shorts, Jam ──
  [`${STUDIO}/jam-front-5.jpg`]: 'Front view of red Jam Sierra hiking shorts, hands in the side pockets',
  [`${STUDIO}/jam-front-3.jpg`]: 'Smiling woman in red Jam Sierra hiking shorts, hands in the side pockets',
  [`${STUDIO}/jam-34-1.jpg`]: 'Side view of red Jam Sierra hiking shorts from the waist to mid-thigh, hand on hip',
  [`${STUDIO}/jam-side-1.jpg`]: 'Full-length side view of red Jam Sierra hiking shorts, hand in the pocket',
  [`${STUDIO}/jam-back-1.jpg`]: 'Back view of red Jam Sierra hiking shorts with an elastic waistband',
  [`${STUDIO}/jam-detail-2.jpg`]: 'Close-up of the elastic waistband and relaxed fit of the red Jam Sierra hiking shorts',
  [`${STUDIO}/jam-detail-4.jpg`]: 'Close-up of the hem and woven Tualmi label on the red Jam Sierra hiking shorts',
  [`${STUDIO}/jam-fun-1.jpg`]: 'Laughing woman folded forward in red Jam Sierra hiking shorts and hiking shoes',
  [`${STUDIO}/jam-fun-6.jpg`]: 'Smiling woman lying on her stomach in red Jam Sierra hiking shorts',

  // ── Sierra Shorts, Picnic ──
  [`${STUDIO}/picnic-front-1.jpg`]: 'Front view of pink gingham Picnic Sierra hiking shorts, hands in the side pockets',
  [`${STUDIO}/picnic-34-1.jpg`]: 'Side view of pink gingham Picnic Sierra hiking shorts, hand on hip',
  [`${STUDIO}/picnic-side-1.jpg`]: 'Woman walking in pink gingham Picnic Sierra hiking shorts, seen from the side',
  [`${STUDIO}/picnic-back-2.jpg`]: 'Back view of pink gingham Picnic Sierra hiking shorts with an elastic waistband',
  [`${STUDIO}/picnic-detail-2.jpg`]: 'Close-up of the pink gingham print and woven Tualmi label on the Picnic Sierra hiking shorts',
  [`${STUDIO}/picnic-fun-4.jpg`]: 'Woman in a bridge pose with one leg raised in pink gingham Picnic Sierra hiking shorts',
  [`${STUDIO}/picnic-steph-34-2.jpg`]: 'Back view of a woman in pink gingham Picnic Sierra hiking shorts and hiking boots',
  [`${STUDIO}/picnic-steph-side-1.jpg`]: 'Side view of a woman in pink gingham Picnic Sierra hiking shorts and a long-sleeve top',
  [`${STUDIO}/picnic-steph-fun-4.jpg`]: 'Smiling woman sitting and leaning back in pink gingham Picnic Sierra hiking shorts',

  // ── Sierra Shorts, Confetti ──
  [`${STUDIO}/confetti-front-1.jpg`]: 'Front view of Confetti Sierra hiking shorts in a retro circle print of green, pink and brown',
  [`${STUDIO}/confetti-34-1.jpg`]: 'Smiling woman in retro circle print Confetti Sierra hiking shorts, hand on hip',
  [`${STUDIO}/confetti-34-2.jpg`]: 'Woman leaning forward in retro circle print Confetti Sierra hiking shorts, hand on her knee',
  [`${STUDIO}/confetti-side-1.jpg`]: 'Side view of a woman mid-step in retro circle print Confetti Sierra hiking shorts',
  [`${STUDIO}/confetti-34-3.jpg`]: 'Back view of a woman looking over her shoulder in retro circle print Confetti Sierra hiking shorts',
  [`${STUDIO}/confetti-detail-2.jpg`]: 'Close-up back view of the Confetti Sierra hiking shorts, showing the circle print and elastic waistband',
  [`${STUDIO}/confetti-detail-3.jpg`]: 'Close-up of a hand in the side pocket of the Confetti Sierra hiking shorts, woven Tualmi label at the hem',
  [`${STUDIO}/confetti-fun-1.jpg`]: 'Woman balancing on one foot with her arms out in retro circle print Confetti Sierra hiking shorts',

  // ── Sierra Shorts, outdoors ──
  [`${LIFE}/picnic-life-1.jpg`]: 'Pink gingham Picnic Sierra Shorts and clogs in front of a vintage truck',
  [`${LIFE}/picnic-life-2.jpg`]: 'Woman stepping up onto a boulder in pink gingham Picnic Sierra hiking shorts',
  [`${LIFE}/picnic-life-3.jpg`]: 'Woman sitting on a wooden rail by the water in pink gingham Picnic Sierra Shorts, seen from behind',
  [`${LIFE}/picnic-life-4.jpg`]: 'Woman on a sunlit trail in pink gingham Picnic Sierra hiking shorts',
  [`${LIFE}/picnic-life-5.jpg`]: 'Two friends running through a golden field in Picnic and Confetti Sierra Shorts',
  [`${LIFE}/confetti-life-1.jpg`]: 'Hiker wearing a backpack and retro circle print Confetti Sierra hiking shorts',
  [`${LIFE}/confetti-life-2.jpg`]: 'Woman standing in a rocky canyon in Confetti Sierra hiking shorts and a bandana',
  [`${LIFE}/confetti-life-3.jpg`]: 'Two friends laughing in a golden field in Confetti and Picnic Sierra Shorts',
  [`${LIFE}/confetti-life-4.jpg`]: 'Woman climbing a sandstone slope at golden hour in Confetti Sierra hiking shorts',
  [`${LIFE}/confetti-life-5.jpg`]: 'Two friends seen from behind in a golden field in Picnic and Confetti Sierra Shorts',
  [`${LIFE}/jam-life-1.jpg`]: 'Woman leaning on a green truck in red Jam Sierra Shorts and a matching headband',
  [`${LIFE}/jam-life-2.jpg`]: 'Woman on a shaded dirt trail in red Jam Sierra hiking shorts and a long-sleeve top',
  [`${LIFE}/jam-life-3.jpg`]: 'Woman running on a dirt trail in red Jam Sierra hiking shorts and trail shoes',

  // ── Trailblazing Club Tote ──
  [`${TOTE}/tote-1.jpg`]: 'Cream cotton Tualmi Trailblazing Club tote bag filled with flowers, held in front of a white skirt',
  [`${TOTE}/tote-2.jpg`]: 'Woman carrying the Tualmi Trailblazing Club cotton tote bag on her shoulder, flowers inside',
  [`${TOTE}/tote-3.jpg`]: 'Close view of the Tualmi Trailblazing Club tote bag with its pink hiker artwork, filled with flowers',
  [`${TOTE}/tote-4.jpg`]: 'Tualmi Trailblazing Club cotton tote bag held by its long straps beside a palm tree',
  [`${TOTE}/tote-5.jpg`]: 'Back view of a woman with the Tualmi Trailblazing Club tote bag on her shoulder and an iced drink in hand',
  [`${TOTE}/tote-6.jpg`]: 'Woman sitting on the grass beside the Tualmi Trailblazing Club cotton tote bag',
};

/** The written description for a photo, or `fallback` if it doesn't have one yet. */
export function photoAlt(src: string | undefined | null, fallback: string): string {
  return (src && PHOTO_ALT[src]) || fallback;
}
