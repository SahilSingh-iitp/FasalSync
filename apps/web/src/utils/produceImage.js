import bananaPhoto from '../assets/produce/banana.jpg';
import mixedProducePhoto from '../assets/produce/mixed-produce.jpg';
import mangoPhoto from '../assets/produce/mango.jpg';
import okraPhoto from '../assets/produce/okra.jpg';
import onionPhoto from '../assets/produce/onion.jpg';
import potatoPhoto from '../assets/produce/potato.jpg';
import ricePhoto from '../assets/produce/rice.jpg';
import spinachPhoto from '../assets/produce/spinach.jpg';
import tomatoPhoto from '../assets/produce/tomato.jpg';
import wheatPhoto from '../assets/produce/wheat.jpg';

const CROP_PHOTOS = [
  { match: /banana/, url: bananaPhoto },
  { match: /potato/, url: potatoPhoto },
  { match: /tomato/, url: tomatoPhoto },
  { match: /onion/, url: onionPhoto },
  { match: /mango/, url: mangoPhoto },
  { match: /spinach|lettuce|leaf|green/, url: spinachPhoto },
  { match: /okra/, url: okraPhoto },
  { match: /rice/, url: ricePhoto },
  { match: /wheat|grain/, url: wheatPhoto },
];

const FALLBACK_PHOTO = mixedProducePhoto;

/** Uses a listing's own photo when supplied, otherwise a real crop photo. */
export function produceImage(item = {}) {
  const customUrl = typeof item.image_url === 'string' ? item.image_url.trim() : '';
  if (customUrl) return customUrl;

  const crop = String(item.crop || '');
  const photo = CROP_PHOTOS.find(({ match }) => match.test(crop))?.url || FALLBACK_PHOTO;
  return photo;
}

export function fallbackProduceImage() {
  return FALLBACK_PHOTO;
}
