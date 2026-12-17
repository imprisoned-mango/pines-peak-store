export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const payload = await request.text();
    const event = JSON.parse(payload);

    if (event.type !== "checkout.session.completed") {
      return new Response("Ignored event type", { status: 200 });
    }

    const session = event.data.object;
    const productId = session.metadata?.product_id;
    const variantId = Number(session.metadata?.variant_id);
    const shipping = session.shipping_details?.address || session.customer_details?.address;
    const customerName = session.shipping_details?.name || session.customer_details?.name || "Customer";
    const nameParts = customerName.trim().split(" ");
    const firstName = nameParts[0] || "Customer";
    const lastName = nameParts.slice(1).join(" ") || "-";

    if (!productId || !variantId || !shipping) {
      return new Response("Missing order metadata or shipping address", { status: 400 });
    }

    const shopId = env.PRINTIFY_SHOP_ID || "19542972";

    const orderBody = {
      external_id: session.id,
      line_items: [
        {
          product_id: productId,
          variant_id: variantId,
          quantity: 1,
        },
      ],
      shipping_method: 1,
      send_shipping_notification: true,
      address_to: {
        first_name: firstName,
        last_name: lastName,
        email: session.customer_details?.email || "",
        phone: session.customer_details?.phone || "",
        country: shipping.country || "US",
        region: shipping.state || "",
        address1: shipping.line1 || "",
        address2: shipping.line2 || "",
        city: shipping.city || "",
        zip: shipping.postal_code || "",
      },
    };

    const printifyRes = await fetch(
      `https://api.printify.com/v1/shops/${shopId}/orders.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.PRINTIFY_API_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(orderBody),
      }
    );

    if (!printifyRes.ok) {
      const errText = await printifyRes.text();
      console.error("Printify order error:", errText);
      return new Response("Printify error", { status: 500 });
    }

    return new Response("Order sent to Printify", { status: 200 });
  } catch (err) {
    console.error("Webhook error:", err);
    return new Response("Webhook failed", { status: 400 });
  }
}
