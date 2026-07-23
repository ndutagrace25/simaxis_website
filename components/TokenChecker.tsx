"use client";

import { motion } from "framer-motion";
import { KeyRound, Copy, Loader2 } from "lucide-react";
import { useState } from "react";
import Swal from "sweetalert2";

const TOKEN_API_URL =
  process.env.NEXT_PUBLIC_TOKEN_API_URL ||
  "https://simaxis-backend.onrender.com";

interface TokenResult {
  token: string;
  amount: number;
  units: number;
  date_generated: string;
}

const TokenChecker = () => {
  const [meterNumber, setMeterNumber] = useState("");
  const [paymentCode, setPaymentCode] = useState("");
  const [isChecking, setIsChecking] = useState(false);
  const [result, setResult] = useState<TokenResult | null>(null);

  const handleCheckToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsChecking(true);
    setResult(null);

    try {
      const response = await fetch(
        `${TOKEN_API_URL}/tokens/public/last-token?meter_number=${encodeURIComponent(
          meterNumber.trim()
        )}&payment_code=${encodeURIComponent(paymentCode.trim())}`
      );
      const data = await response.json();

      if (response.ok) {
        setResult({
          token: data.token,
          amount: data.amount,
          units: data.units,
          date_generated: data.date_generated,
        });
      } else if (response.status === 429) {
        await Swal.fire({
          title: "Too Many Attempts",
          text: "You've tried this too many times. Please wait a few minutes before trying again, or message us below.",
          icon: "warning",
          confirmButtonText: "OK",
          confirmButtonColor: "#3fb6bf",
        });
      } else {
        await Swal.fire({
          title: "Token Not Found",
          text:
            data.message ||
            "We couldn't find a token for that meter number and payment code. Please double-check both values, or message us below.",
          icon: "error",
          confirmButtonText: "OK",
          confirmButtonColor: "#3fb6bf",
        });
      }
    } catch (error) {
      await Swal.fire({
        title: "Something Went Wrong",
        text: "We couldn't reach the token service right now. Please try again shortly, or message us below.",
        icon: "error",
        confirmButtonText: "OK",
        confirmButtonColor: "#ef4444",
      });
    } finally {
      setIsChecking(false);
    }
  };

  const copyToken = () => {
    if (!result) return;
    navigator.clipboard.writeText(result.token);
    Swal.fire({
      toast: true,
      position: "top-end",
      showConfirmButton: false,
      timer: 1500,
      icon: "success",
      title: "Token copied",
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      viewport={{ once: true }}
      className="bg-gray-50 rounded-2xl shadow-lg p-8 mb-16"
    >
      <div className="flex items-center space-x-3 mb-3">
        <div className="bg-primary-400/10 p-2 rounded-lg">
          <KeyRound className="w-6 h-6 text-primary-400" />
        </div>
        <h3 className="text-2xl font-bold text-[#424242]">
          Didn&apos;t Get Your Token SMS?
        </h3>
      </div>
      <p className="text-gray-500 mb-6">
        Enter your meter number and the M-Pesa payment code from your
        confirmation message to retrieve your last token instantly. If you
        still can&apos;t find it, message us using the form below.
      </p>

      <form
        onSubmit={handleCheckToken}
        className="grid sm:grid-cols-2 gap-4 mb-6"
      >
        <input
          type="text"
          value={meterNumber}
          onChange={(e) => setMeterNumber(e.target.value)}
          required
          placeholder="Meter number"
          className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition"
        />
        <input
          type="text"
          value={paymentCode}
          onChange={(e) => setPaymentCode(e.target.value)}
          required
          placeholder="M-Pesa payment code"
          className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:border-primary-400 focus:ring-2 focus:ring-primary-100 outline-none transition"
        />
        <button
          type="submit"
          disabled={isChecking}
          className="btn-primary sm:col-span-2 flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isChecking ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Checking...
            </>
          ) : (
            "Check My Token"
          )}
        </button>
      </form>

      {result && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-primary-200 rounded-xl p-6"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
              Your Token
            </span>
            <button
              type="button"
              onClick={copyToken}
              className="flex items-center text-primary-400 hover:text-primary-500 text-sm font-medium"
            >
              <Copy className="w-4 h-4 mr-1" />
              Copy
            </button>
          </div>
          <p className="text-2xl font-bold text-[#424242] tracking-wider mb-4 break-all">
            {result.token}
          </p>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div>
              <span className="block text-gray-500">Amount</span>
              <span className="font-semibold text-[#424242]">
                KES {result.amount}
              </span>
            </div>
            <div>
              <span className="block text-gray-500">Units</span>
              <span className="font-semibold text-[#424242]">
                {result.units}
              </span>
            </div>
            <div>
              <span className="block text-gray-500">Date</span>
              <span className="font-semibold text-[#424242]">
                {new Date(result.date_generated).toLocaleString()}
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
};

export default TokenChecker;
