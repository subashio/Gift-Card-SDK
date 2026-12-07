const en = {
  store: "Store", myCards: "My cards", orders: "Orders", close: "Close", search: "Search brands…", allBrands: "All brands",
  discover: "Discover", collection: "The collection", findGift: "Find the perfect gift", exploreHero: "Explore gift cards",
  featured: "Featured", sortBy: "Sort", sortPopular: "Popular", sortAlpha: "A–Z", sortNewest: "Newest",
  noMatch: "No brands match your search.", retry: "Try again", loadFail: "We couldn't load the store.",
  signIn: "Please sign in to continue.", amount: "Amount", customAmount: "Custom amount", quantity: "Quantity",
  payWith: "Pay with", cash: "Cash", points: "Points", mixed: "Points + cash", pointsBalance: "Your balance",
  giftThis: "Send as a gift", recipientName: "Recipient name", recipientEmail: "Recipient email", message: "Personal message",
  faceValue: "Gift card value", fees: "Fees", youPay: "You pay", pointsUsed: "Points used", cashDue: "Pay in cash",
  buy: "Continue", payAmount: "Pay {amount}", redeemPoints: "Redeem {points} points", payMixed: "Pay {amount} + {points} pts",
  terms: "Terms & conditions", howToRedeem: "How to redeem", validFor: "Valid for {days} days", online: "Online", inStore: "In-store", both: "Online & in-store",
  working: "Working on it…", creatingOrder: "Creating your order", payment: "Payment", waitingPayment: "Waiting for payment",
  issuing: "Issuing your gift card", cancel: "Cancel", done: "Done", viewMyCards: "View my cards",
  successTitle: "Your gift card is ready", failedTitle: "That didn't go through", failedBody: "You haven't been charged, or any payment will be refunded automatically.",
  sandboxGateway: "Sandbox payment", sandboxPay: "Pay successfully", sandboxFail: "Simulate failure",
  sandboxNote: "Test mode. No real money is moved.", openGateway: "Opening secure payment…", reveal: "Reveal code",
  copy: "Copy", copied: "Copied", code: "Code", pin: "PIN", resend: "Resend", resent: "Sent", checkBalance: "Check balance", balance: "Balance",
  expires: "Expires {date}", noCards: "No gift cards yet.", noOrders: "No orders yet.", browse: "Browse the store",
  powered: "Powered by Pixller", pts: "pts", status_created: "Created", status_payment_pending: "Awaiting payment", status_paid: "Paid",
  status_issuing: "Issuing", status_issued: "Issued", status_failed: "Failed", status_refunded: "Refunded", status_expired: "Expired",
  err_insufficient_points: "You don't have enough points for this order.", err_supplier_unavailable: "This brand is temporarily unavailable. Please try again shortly.",
  err_quote_expired: "The price expired. Please try again.", err_network_error: "Can't reach the server. Check your connection.",
  err_timeout: "That took too long. Please try again.", err_session_required: "Please sign in to continue.", err_session_expired: "Your session expired. Please sign in again.",
  err_generic: "Something went wrong. Please try again.", stillProcessing: "Still processing. We'll show it in My cards shortly.",
  sandboxBanner: "Sandbox simulator", min: "Min", max: "Max", selectAmount: "Select an amount", orderId: "Order",
} as const;

export type MessageKey = keyof typeof en;

const hi: Partial<Record<MessageKey, string>> = {
  store: "स्टोर", myCards: "मेरे कार्ड", orders: "ऑर्डर", close: "बंद करें", search: "ब्रांड खोजें…", allBrands: "सभी ब्रांड",
  discover: "खोजें", collection: "कलेक्शन", findGift: "सही उपहार चुनें", exploreHero: "गिफ्ट कार्ड देखें", featured: "ख़ास",
  sortBy: "क्रमबद्ध", sortPopular: "लोकप्रिय", sortAlpha: "A–Z", sortNewest: "नया", noMatch: "कोई ब्रांड नहीं मिला।",
  retry: "फिर कोशिश करें", loadFail: "स्टोर लोड नहीं हो सका।", signIn: "जारी रखने के लिए साइन इन करें।", amount: "राशि",
  customAmount: "अपनी राशि", quantity: "मात्रा", payWith: "भुगतान का तरीका", cash: "नकद", points: "पॉइंट्स", mixed: "पॉइंट्स + नकद",
  pointsBalance: "आपका बैलेंस", giftThis: "उपहार के रूप में भेजें", recipientName: "प्राप्तकर्ता का नाम", recipientEmail: "प्राप्तकर्ता का ईमेल",
  message: "निजी संदेश", faceValue: "गिफ्ट कार्ड मूल्य", fees: "शुल्क", youPay: "आप देंगे", pointsUsed: "उपयोग किए गए पॉइंट्स", cashDue: "नकद भुगतान",
  buy: "आगे बढ़ें", payAmount: "{amount} चुकाएँ", redeemPoints: "{points} पॉइंट्स रिडीम करें", payMixed: "{amount} + {points} पॉइंट्स",
  terms: "नियम व शर्तें", howToRedeem: "रिडीम कैसे करें", validFor: "{days} दिन तक मान्य", online: "ऑनलाइन", inStore: "स्टोर में", both: "ऑनलाइन और स्टोर",
  working: "प्रक्रिया जारी है…", creatingOrder: "ऑर्डर बन रहा है", payment: "भुगतान", waitingPayment: "भुगतान की प्रतीक्षा", issuing: "गिफ्ट कार्ड जारी हो रहा है",
  cancel: "रद्द करें", done: "हो गया", viewMyCards: "मेरे कार्ड देखें", successTitle: "आपका गिफ्ट कार्ड तैयार है", failedTitle: "यह पूरा नहीं हो सका",
  failedBody: "आपसे शुल्क नहीं लिया गया, या भुगतान अपने आप रिफ़ंड हो जाएगा।", reveal: "कोड दिखाएँ", copy: "कॉपी", copied: "कॉपी हुआ", code: "कोड",
  pin: "पिन", resend: "दोबारा भेजें", resent: "भेजा गया", checkBalance: "बैलेंस देखें", balance: "बैलेंस", expires: "{date} को समाप्त",
  noCards: "अभी कोई गिफ्ट कार्ड नहीं।", noOrders: "अभी कोई ऑर्डर नहीं।", browse: "स्टोर देखें", pts: "पॉइंट्स",
  status_payment_pending: "भुगतान बाकी", status_paid: "भुगतान हुआ", status_issuing: "जारी हो रहा है", status_issued: "जारी", status_failed: "विफल", status_refunded: "रिफ़ंड", status_expired: "समाप्त",
  err_insufficient_points: "इस ऑर्डर के लिए पर्याप्त पॉइंट्स नहीं हैं।", err_network_error: "सर्वर से संपर्क नहीं हो पा रहा।", err_generic: "कुछ गड़बड़ हुई। फिर कोशिश करें।",
};

const dictionaries: Record<string, Partial<Record<MessageKey, string>>> = { en, hi };

export type Translate = (key: MessageKey, vars?: Record<string, string | number>) => string;

export function createTranslator(locale = "en", overrides: Record<string, string> = {}): Translate {
  const lang = locale.toLowerCase().split("-")[0];
  const dict = dictionaries[lang] ?? {};
  return (key, vars) => {
    let s = overrides[key] ?? dict[key] ?? en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
    return s;
  };
}

export const intlLocale = (locale = "en") => (locale.toLowerCase().startsWith("hi") ? "hi-IN" : locale.includes("-") ? locale : "en-IN");
