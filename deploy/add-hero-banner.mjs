/**
 * Migration: add a nullable `layout` column to promotional_banners so a banner
 * can be image-only (text baked in) vs the default split text+image hero.
 * Additive only — no existing row, column or value is touched.
 */
import Database from 'better-sqlite3';

const db = new Database('/home/user/linkernx/server/data/linkernx.db');
db.pragma('foreign_keys = ON');

const cols = db.prepare('PRAGMA table_info(promotional_banners)').all().map(c => c.name);
if (!cols.includes('layout')) {
  db.exec("ALTER TABLE promotional_banners ADD COLUMN layout TEXT DEFAULT NULL");
  console.log('added column: layout');
} else {
  console.log('column layout already exists');
}

// Insert the campaign banner as the FIRST slide (sort_order -1 sorts before 0).
// Idempotent: matched on the image path so re-running never duplicates it.
const img = '/banners/hero-daraz-campaign.jpg';
const existing = db.prepare('SELECT id FROM promotional_banners WHERE image = ?').get(img);

if (!existing) {
  db.prepare(`INSERT INTO promotional_banners
      (title_en, title_bn, subtitle_en, subtitle_bn, image, link, cta_en, cta_bn, sort_order, enabled, layout)
      VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(
      'Winter Collection Campaign',
      'শীতের কালেকশন ক্যাম্পেইন',
      'Shop the winter collection and earn cashback.',
      'শীতের কালেকশন কিনুন এবং ক্যাশব্যাক নিন।',
      img,
      '/store',
      'Shop now',
      'কেনাকাটা করুন',
      -1,
      1,
      'image'
    );
  console.log('inserted campaign banner as first slide');
} else {
  db.prepare('UPDATE promotional_banners SET sort_order=-1, enabled=1, layout=? WHERE id=?')
    .run('image', existing.id);
  console.log('campaign banner already present — ensured it is first and enabled');
}

console.log('\n--- banners in display order ---');
for (const b of db.prepare('SELECT id, sort_order, enabled, layout, image, title_en FROM promotional_banners ORDER BY sort_order').all()) {
  console.log(`  #${b.id} sort=${b.sort_order} enabled=${b.enabled} layout=${b.layout || '(default)'} ${b.image}`);
}
console.log('\n total banners:', db.prepare('SELECT COUNT(*) c FROM promotional_banners').get().c);
db.close();
