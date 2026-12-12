import { publicAsset } from './assets';

export async function renderShareCard({ link, date, meal, theme }) {
  const { default: qrCode } = await import('qrcode');
  const { modules } = qrCode.create(link, { errorCorrectionLevel: 'M' });
  const logo = new Image();
  logo.src = publicAsset(theme.icons?.brand || 'assets/logo.svg');
  await logo.decode();

  const canvas = document.createElement('canvas');
  const width = 880;
  canvas.width = width;
  canvas.height = 1120;
  const context = canvas.getContext('2d');
  const { colors } = theme;

  function roundedBox(x, y, boxWidth, boxHeight, radius, fill) {
    context.beginPath();
    context.roundRect(x, y, boxWidth, boxHeight, radius);
    context.fillStyle = fill;
    context.fill();
  }

  function label(value, y, size, color, weight = 500) {
    context.font = `${weight} ${size}px "PingFang SC", "Microsoft YaHei", sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = color;
    context.fillText(value, width / 2, y);
  }

  context.fillStyle = colors.canvas;
  context.fillRect(0, 0, width, canvas.height);
  roundedBox(30, 30, 820, 1060, 50, colors.line);
  roundedBox(33, 33, 814, 1054, 48, colors.paper);
  roundedBox(58, 58, 764, 284, 36, colors.hero);
  roundedBox(377, 72, 126, 126, 38, colors['accent-soft']);

  const logoScale = 110 / Math.max(logo.naturalWidth, logo.naturalHeight);
  const logoWidth = logo.naturalWidth * logoScale;
  const logoHeight = logo.naturalHeight * logoScale;
  context.drawImage(logo, (width - logoWidth) / 2, 135 - logoHeight / 2, logoWidth, logoHeight);
  label('Twinkle 一起点菜', 236, 48, colors.text, 700);
  label(`${date} · ${meal}`, 298, 34, colors.muted);

  // Align every module to whole pixels and keep four white modules around the code.
  const moduleSize = Math.floor(610 / (modules.size + 8));
  const side = (modules.size + 8) * moduleSize;
  const left = Math.floor((width - side) / 2);
  const top = 687 - Math.floor(side / 2);
  roundedBox(left - 18, top - 18, side + 36, side + 36, 22, colors.line);
  context.fillStyle = '#fff';
  context.fillRect(left, top, side, side);
  context.fillStyle = theme.scheme === 'dark' ? colors.canvas : colors.text;
  for (let row = 0; row < modules.size; row++) {
    for (let column = 0; column < modules.size; column++) {
      if (modules.get(row, column)) {
        context.fillRect(
          left + (column + 4) * moduleSize,
          top + (row + 4) * moduleSize,
          moduleSize,
          moduleSize,
        );
      }
    }
  }
  label('扫码打开点菜', 1042, 34, colors['accent-strong'], 600);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('二维码生成失败'))),
      'image/png',
    );
  });
}
