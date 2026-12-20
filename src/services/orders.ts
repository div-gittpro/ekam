import type { CartItem, Result } from '../types';
import { fail, requireClient } from '../lib/supabase';
import type { BagExtras, CheckoutDetails } from '../lib/checkout';

/**
 * Records a checkout as an order. The database function looks up every price
 * itself; only product ids, quantities and colours are sent from the browser.
 */
export async function recordOrder(ref: string, cart: CartItem[], extras: BagExtras, d: CheckoutDetails): Promise<Result<{ total: number }>> {
  try {
    const { data, error } = await requireClient().rpc('place_order', {
      p_reference: ref,
      p_customer: {
        name: d.name.trim(),
        phone: d.phone.trim(),
        email: d.email.trim(),
        payment: d.payment,
        address: {
          line1: d.address1.trim(),
          line2: d.address2.trim(),
          landmark: d.landmark.trim(),
          city: d.city.trim(),
          state: d.state.trim(),
          pincode: d.pincode.trim(),
          country: d.country.trim(),
        },
      },
      p_items: cart.map((item) => {
        const i = item.product.shades.indexOf(item.selectedShade);
        return { product_id: item.product.id, quantity: item.quantity, colour: item.selectedShade ? item.product.shadeLabels[i] || '' : '' };
      }),
      p_extras: { fall_pico: extras.fallPico, underskirt: extras.underskirt, gift_box: extras.giftBox, gift_note: extras.giftNote },
    });
    if (error) return fail(error, 'Your order was sent on WhatsApp but could not be saved on our side.');
    return { ok: true, data: { total: Number((data as { total?: number })?.total ?? extras.total) } };
  } catch (err) {
    return fail(err, 'Your order was sent on WhatsApp but could not be saved on our side.');
  }
}
