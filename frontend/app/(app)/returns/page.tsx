import { Register } from "@/components/pos/Register";

// Returns and exchanges: the same register, started from an earlier bill.
export default function ReturnsPage() {
  return <Register mode="return" />;
}
