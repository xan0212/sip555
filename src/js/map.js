/**
 * Click-to-load map.
 *
 * A Google Maps iframe pulls roughly a megabyte and sets tracking cookies the
 * moment it mounts. Most visitors just want the address, so it stays out of the
 * page until someone actually asks for it.
 */
export function initMap(shop) {
  const face = document.getElementById('mapface');
  const box = document.getElementById('map');
  if (!face || !box) return;

  face.addEventListener(
    'click',
    () => {
      const { lat, lng } = shop.address;
      const frame = document.createElement('iframe');
      frame.src = `https://maps.google.com/maps?q=${lat},${lng}&z=17&output=embed`;
      frame.title = `Map showing ${shop.name} at ${shop.address.line1}`;
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer-when-downgrade';
      frame.setAttribute('allowfullscreen', '');
      box.replaceChildren(frame);
    },
    { once: true }
  );
}
