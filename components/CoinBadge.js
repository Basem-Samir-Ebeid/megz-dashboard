import Link from 'next/link';
import { getBalance } from '@/lib/coins';

export default async function CoinBadge({ userId }) {
  const b = await getBalance(userId);
  if (b == null) return null;
  return <Link href="/dashboard/wallet" className="btn sm coin-badge" title="محفظتي">🪙 {b.toLocaleString('en')}</Link>;
}
