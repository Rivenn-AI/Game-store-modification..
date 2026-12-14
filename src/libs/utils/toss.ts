import Errors, { HttpCode, Message } from "../Errors";

const CONFIRM_URL = "https://api.tosspayments.com/v1/payments/confirm";
const WON_PER_DOLLAR = 1400;

export const toWon = (dollars: number) => Math.round(dollars * WON_PER_DOLLAR);

export const isTossOn = () => Boolean(process.env.TOSS_SECRET_KEY);

export const checkTossKeys = () => {
  const clientKey = process.env.TOSS_CLIENT_KEY;
  const secretKey = process.env.TOSS_SECRET_KEY;
  if (!clientKey && !secretKey) return;

  if (!clientKey?.startsWith("test_gck_") || !secretKey?.startsWith("test_gsk_")) {
    throw new Error(
      "TOSS_CLIENT_KEY must start with test_gck_ and TOSS_SECRET_KEY with test_gsk_",
    );
  }
};

export const confirmTossPayment = async (
  paymentKey: string,
  tossOrderId: string,
  amount: number,
): Promise<void> => {
  const auth = Buffer.from(`${process.env.TOSS_SECRET_KEY}:`).toString("base64");

  const response = await fetch(CONFIRM_URL, {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
      "Idempotency-Key": paymentKey,
    },
    body: JSON.stringify({ paymentKey, orderId: tossOrderId, amount }),
    signal: AbortSignal.timeout(20000),
  });
  const payment: any = await response.json();

  if (!response.ok || payment.status !== "DONE") {
    console.log("Error, confirmTossPayment:", payment.code ?? payment.status);
    throw new Errors(HttpCode.BAD_REQUEST, Message.PAYMENT_FAILED);
  }
};
