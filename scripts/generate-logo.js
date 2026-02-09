#!/usr/bin/env node
/**
 * Generate GetFit app icons from SVG.
 * Run: npx sharp-cli or npm install sharp --save-dev && node scripts/generate-logo.js
 *
 * Alternative: Use an online converter (e.g. cloudconvert.com) to convert
 * assets/logo.svg to icon.png (1024x1024), favicon.png (48x48),
 * splash.png (1284x2778), and adaptive-icon.png (1024x1024).
 */
const fs = require('fs');
const path = require('path');

async function generateLogos() {
  try {
    const sharp = require('sharp');
    const assetsDir = path.join(__dirname, '..', 'assets');
    const svgPath = path.join(assetsDir, 'logo.svg');

    if (!fs.existsSync(svgPath)) {
      console.error('logo.svg not found in assets/');
      process.exit(1);
    }

    const svgBuffer = fs.readFileSync(svgPath);

    // Generate icon.png (1024x1024)
    await sharp(svgBuffer)
      .resize(1024, 1024)
      .png()
      .toFile(path.join(assetsDir, 'icon.png'));
    console.log('Generated icon.png');

    // Generate favicon.png (48x48)
    await sharp(svgBuffer)
      .resize(48, 48)
      .png()
      .toFile(path.join(assetsDir, 'favicon.png'));
    console.log('Generated favicon.png');

    // Generate adaptive-icon.png (1024x1024) - same as icon
    await sharp(svgBuffer)
      .resize(1024, 1024)
      .png()
      .toFile(path.join(assetsDir, 'adaptive-icon.png'));
    console.log('Generated adaptive-icon.png');

    // Generate splash.png - center logo on transparent/solid background
    const splashWidth = 1284;
    const splashHeight = 2778;
    const logoSize = 512;
    const left = (splashWidth - logoSize) / 2;
    const top = (splashHeight - logoSize) / 2;

    await sharp({
      create: {
        width: splashWidth,
        height: splashHeight,
        channels: 3,
        background: { r: 0, g: 0, b: 0 } // #000000 black - matches logo
      }
    })
      .composite([{
        input: await sharp(svgBuffer).resize(logoSize, logoSize).png().toBuffer(),
        left: Math.round(left),
        top: Math.round(top)
      }])
      .png()
      .toFile(path.join(assetsDir, 'splash.png'));
    console.log('Generated splash.png');

    console.log('Done! All GetFit logos generated.');
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND') {
      console.log('Install sharp first: npm install sharp --save-dev');
      console.log('Then run: node scripts/generate-logo.js');
    } else {
      console.error(err);
    }
    process.exit(1);
  }
}

generateLogos();
