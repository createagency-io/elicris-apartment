/**
 * "₦120,000". The ₦ sign is drawn in Inter because Cormorant Garamond
 * doesn't include it.
 */
export function Price({ amount, className }: { amount: number; className?: string }) {
  return (
    <span className={className}>
      <span className="font-sans text-[0.72em] font-light">₦</span>
      {amount.toLocaleString("en-NG")}
    </span>
  );
}
