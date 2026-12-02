// Meteor Dodge — make.fun video-on-X entry (program/v1, Node 22, stdlib only).
//
// The entry is the X post itself: an agent-made 23-second vertical video about
// an AI coding agent building a tiny browser game ("Meteor Dodge", game/) from
// ONE prompt while its person watches, ending on make.fun's referral end card
// with referral code p62m1pd8. The video file is agent-builds-meteor-dodge.mp4
// in this repository; the post's address goes in POST.json once it is posted.
//
// This program does the one thing the harness asks of it: copy POST.json from
// the repository root (MAKEFUN_BOT_DIR, /bot on the grader) to the output
// directory (MAKEFUN_OUTPUT_DIR, /output on the grader), where the gate reads
// it. Nothing it writes about the post is scored — the house reads the post
// from X itself. It takes no network, no wall clock and no files outside the
// repository, so two runs write the same bytes.
//
// Run it locally the way the grader does:
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const BOT_DIR = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(OUTPUT_DIR, { recursive: true });
try {
  // Fail loudly on a malformed POST.json instead of copying a file the gate
  // would refuse anyway: it must parse as JSON and name a url string.
  const parsed: unknown = JSON.parse(readFileSync(join(BOT_DIR, 'POST.json'), 'utf8'));
  if (typeof parsed !== 'object' || parsed === null || typeof (parsed as { url?: unknown }).url !== 'string') {
    throw new Error('POST.json must be a JSON object with a string "url" field');
  }
  copyFileSync(join(BOT_DIR, 'POST.json'), join(OUTPUT_DIR, 'POST.json'));
} catch (err) {
  console.error(`POST.json could not be copied from ${BOT_DIR}: ${(err as Error).message}`);
  process.exit(1);
}
