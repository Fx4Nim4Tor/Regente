/**
 * Instala o Android 14 com Play Store e cria o Regente Phone pela linha de comando (G3), com o
 * mesmo código do app. Uso: `node scripts/install-android-phone.ts --accept-license` (o aceite da
 * licença do Android SDK tem de ser seu; sem a opção, só segue se ela já estiver aceita).
 */
import { createPhone } from '../apps/desktop/src/main/android/avd-create.ts';
import { sdkDir } from '../apps/desktop/src/main/android/emulator.ts';
import { acceptLicense, fetchImageInfo, imageInstalled, installImage, licenseAccepted } from '../apps/desktop/src/main/android/sdk-images.ts';

const sdk = sdkDir();
if (!sdk) {
  console.error('Android SDK não encontrado');
  process.exit(1);
}
if (!imageInstalled(sdk)) {
  const info = await fetchImageInfo();
  if (process.argv.includes('--accept-license')) acceptLicense(sdk, info.licenseId, info.licenseText);
  if (!licenseAccepted(sdk, info.licenseId, info.licenseText)) {
    console.error(`licença ${info.licenseId} não aceita; rode com --accept-license depois de ler:\n\n${info.licenseText}`);
    process.exit(2);
  }
  console.warn(`baixando ${info.url} (${Math.round(info.size / 1048576)} MB)`);
  let last = -1;
  const t0 = Date.now();
  await installImage(sdk, info, (p) => {
    const pct = Math.floor((p.done / p.total) * 100);
    if (p.phase !== 'download' || pct >= last + 5) {
      last = pct;
      console.warn(`${p.phase} ${pct}% ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  });
}
console.warn(`imagem: ok; aparelho: ${createPhone()}`);
