/**
 * Site configuration.
 *
 * Promo video: `desktop` plays on landscape screens, `mobile` on portrait ones.
 * Both files live in `public/assets/video/`. Leave a value empty to use the
 * built-in animated intro for that orientation. If a video fails to load, the
 * animated intro takes over automatically. The film's own soundtrack is on by
 * default; browsers that refuse audible autoplay start it muted and unmute on
 * the first interaction.
 */
export const CONFIG = {
  promoVideo: {
    desktop: './assets/video/musiq-intro-desktop.mp4',
    mobile: './assets/video/musiq-intro-mobile.mp4'
  },
  introDuration: 12,
  apkUrl: './assets/downloads/musiq-v1.1.0.apk',
  apkVersion: '1.1.0',
  apkSize: '7.7 MB',
  supportUrl: './support.html',
  privacyUrl: './privacy.html',
  email: 'webloom.in00@gmail.com',
  supportUpiId: '9815360481@fam',
  supportUpiName: 'sudhir'
};
