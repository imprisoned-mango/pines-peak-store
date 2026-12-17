export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json();
    const { productId, variantId, name, priceCents } = body;

    if (!productId || !variantId || !priceCents) {
      return new Response(
        JSON.stringify({ error: "Missing product details." }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    const origin = new URL(request.url).origin;

    const params = new URLSearchParams();
    params.append("mode", "payment");
    params.append("success_url", `${origin}/?success=true`);
    params.append("cancel_url", `${origin}/?canceled=true`);
    params.append("shipping_address_collection[allowed_countries][]", "US");
    params.append("line_items[0][quantity]", "1");
    params.append("line_items[0][price_data][currency]", "usd");
    params.append("line_items[0][price_data][unit_amount]", String(priceCents));
    params.append("line_items[0][price_data][product_data][name]", name || "Pines & Peak Item");
    params.append("metadata[product_id]", String(productId));
    params.append("metadata[variant_id]", String(variantId));

    const stripeRes = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const session = await stripeRes.json();

    if (!stripeRes.ok) {
      return new Response(
        JSON.stringify({ error: session.error?.message || "Stripe error" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ url: session.url }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: "Server error creating checkout session." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
