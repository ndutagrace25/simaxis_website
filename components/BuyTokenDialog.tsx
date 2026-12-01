"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Zap, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import Swal, { SweetAlertOptions } from "sweetalert2";

const METER_NUMBER_PATTERN = /^[0-9]{11}$/;
// 07XXXXXXXX, 01XXXXXXXX, 7XXXXXXXX, 2547XXXXXXXX or +2547XXXXXXXX
const PHONE_PATTERN = /^(?:\+?254|0)?[17]\d{8}$/;
const MIN_AMOUNT = 10;
const MAX_AMOUNT = 150000;
// How often, and for how long, we check whether the customer has paid.
const POLL_INTERVAL_MS = 3000;
const POLL_TIMEOUT_MS = 2 * 60 * 1000;

interface BuyTokenDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

const emptyForm = { meter_number: "", phone: "", amount: "" };

const BuyTokenDialog = ({ isOpen, onClose }: BuyTokenDialogProps) => {
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Set while waiting for the customer to approve or cancel the M-Pesa prompt.
  const [waiting, setWaiting] = useState<{
    id: string;
    amount: number;
    meter_number: string;
  } | null>(null);
  const waitingRef = useRef(waiting);
  waitingRef.current = waiting;

  const close = () => {
    setWaiting(null);
    onClose();
  };

  // Poll the payment status until it is paid / not paid, or we give up.
  useEffect(() => {
    if (!waiting) return;
    const startedAt = Date.now();
    let stopped = false;

    const finish = async (options: SweetAlertOptions) => {
      if (stopped || waitingRef.current?.id !== waiting.id) return;
      stopped = true;
      setWaiting(null);
      onClose();
      await Swal.fire(options);
    };

    const check = async () => {
      if (stopped) return;
      try {
        const response = await fetch(`/api/buy-token/${waiting.id}`, {
          cache: "no-store",
        });
        const data = await response.json().catch(() => ({}));
        if (data.status === "paid") {
          await finish({
            title: "Payment Received",
            html:
              `We received KES ${waiting.amount.toLocaleString()} for meter <b>${waiting.meter_number}</b>.<br/><br/>` +
              "Your token is on its way by SMS. You can also use <b>Check Your Latest Token</b> on this page.",
            icon: "success",
            confirmButtonText: "OK",
            confirmButtonColor: "#3fb6bf",
          });
          return;
        }
        if (data.status === "not_paid") {
          await finish({
            title: "Payment Not Completed",
            text:
              (data.result_desc ? `${data.result_desc}. ` : "") +
              "No money was taken. You can try again.",
            icon: "warning",
            confirmButtonText: "OK",
            confirmButtonColor: "#3fb6bf",
          });
          return;
        }
      } catch {
        // Network blip: keep trying until the timeout.
      }
      if (Date.now() - startedAt >= POLL_TIMEOUT_MS) {
        await finish({
          title: "Still Waiting for M-Pesa",
          html:
            "We haven't received confirmation from M-Pesa yet.<br/><br/>" +
            "If you entered your PIN and money was deducted, your token will be sent by SMS shortly. " +
            "You can also use <b>Check Your Latest Token</b> on this page in a few minutes.",
          icon: "info",
          confirmButtonText: "OK",
          confirmButtonColor: "#3fb6bf",
        });
      }
    };

    const timer = setInterval(check, POLL_INTERVAL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [waiting?.id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const warn = (title: string, text: string) =>
    Swal.fire({
      title,
      text,
      icon: "warning",
      confirmButtonText: "OK",
      confirmButtonColor: "#3fb6bf",
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const meter_number = form.meter_number.trim();
    const phone = form.phone.replace(/\s/g, "");
    const amount = Number(form.amount);

    if (!METER_NUMBER_PATTERN.test(meter_number)) {
      await warn("Invalid Meter Number", "Meter number must be exactly 11 digits.");
      return;
    }
    if (!PHONE_PATTERN.test(phone)) {
      await warn(
        "Invalid Phone Number",
        "Enter the Safaricom number to pay with, e.g. 0712345678."
      );
      return;
    }
    if (!Number.isInteger(amount) || amount < MIN_AMOUNT || amount > MAX_AMOUNT) {
      await warn(
        "Invalid Amount",
        `Enter a whole amount between KES ${MIN_AMOUNT} and KES ${MAX_AMOUNT.toLocaleString()}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/buy-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ meter_number, phone, amount }),
      });
      const data = await response.json().catch(() => ({}));

      if (response.ok && data.request_id) {
        // Keep the dialog open and wait for the customer to pay or cancel.
        setForm(emptyForm);
        setWaiting({ id: data.request_id, amount, meter_number });
      } else if (response.ok) {
        setForm(emptyForm);
        onClose();
        await Swal.fire({
          title: "Check Your Phone",
          html:
            "An M-Pesa prompt has been sent to your phone. Enter your M-Pesa PIN to pay.<br/><br/>" +
            "Your token will be sent to you by SMS once the payment goes through. " +
            "You can also use <b>Check Your Latest Token</b> on this page.",
          icon: "success",
          confirmButtonText: "OK",
          confirmButtonColor: "#3fb6bf",
        });
      } else {
        await Swal.fire({
          title:
            response.status === 429 ? "Too Many Attempts" : "Payment Not Started",
          text:
            data.message ||
            "We couldn't send the M-Pesa prompt. Please try again, or pay via Paybill.",
          icon: response.status === 429 ? "warning" : "error",
          confirmButtonText: "OK",
          confirmButtonColor: "#3fb6bf",
        });
      }
    } catch (error) {
      await Swal.fire({
        title: "Something Went Wrong",
        text: "We couldn't reach the payment service right now. Please try again shortly, or pay via Paybill.",
        icon: "error",
        confirmButtonText: "OK",
        confirmButtonColor: "#ef4444",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    "w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition";

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            onClick={() => !isSubmitting && close()}
          >
            <div
              className="bg-white rounded-2xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="buy-token-title"
            >
              <div className="flex items-center justify-between p-6 border-b border-gray-200">
                <div className="flex items-center space-x-3">
                  <div className="bg-primary-400/10 p-2 rounded-lg">
                    <Zap className="w-5 h-5 text-primary-400" />
                  </div>
                  <h2 id="buy-token-title" className="text-2xl font-bold text-[#424242]">
                    Buy Tokens
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={close}
                  disabled={isSubmitting}
                  className="p-2 hover:bg-gray-100 rounded-full transition-colors disabled:opacity-50"
                  aria-label="Close"
                >
                  <X className="w-5 h-5 text-gray-600" />
                </button>
              </div>

              {waiting ? (
                <div className="p-6 flex flex-col items-center text-center gap-4">
                  <Loader2 className="w-10 h-10 text-primary-400 animate-spin" />
                  <div>
                    <p className="text-lg font-semibold text-[#424242]">
                      Check your phone
                    </p>
                    <p className="text-gray-500 text-sm mt-1">
                      Enter your M-Pesa PIN to pay KES{" "}
                      {waiting.amount.toLocaleString()} for meter{" "}
                      {waiting.meter_number}. We&apos;ll confirm here once the
                      payment goes through.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    className="text-sm text-gray-500 hover:text-gray-700 underline"
                  >
                    Close (your token will still arrive by SMS if you pay)
                  </button>
                </div>
              ) : (
              <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-4">
                <p className="text-gray-500 text-sm">
                  Pay with M-Pesa. We&apos;ll send a prompt to your phone, and
                  your token will arrive by SMS once you pay.
                </p>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-[#424242]">Meter number</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    name="meter_number"
                    value={form.meter_number}
                    onChange={handleChange}
                    required
                    maxLength={11}
                    placeholder="11-digit meter number"
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-[#424242]">M-Pesa phone number</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    required
                    placeholder="e.g. 0712345678"
                    className={inputClass}
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-sm font-medium text-[#424242]">Amount (KES)</span>
                  <input
                    type="number"
                    inputMode="numeric"
                    name="amount"
                    value={form.amount}
                    onChange={handleChange}
                    required
                    min={MIN_AMOUNT}
                    max={MAX_AMOUNT}
                    step={1}
                    placeholder={`Minimum KES ${MIN_AMOUNT}`}
                    className={inputClass}
                  />
                </label>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="btn-primary flex items-center justify-center mt-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                      Sending prompt...
                    </>
                  ) : (
                    "Pay with M-Pesa"
                  )}
                </button>
              </form>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default BuyTokenDialog;
