'use client';
import { useRouter } from 'next/navigation';
import MemberPicker from './MemberPicker';

export default function ProfilePicker({ guildId }) {
  const router = useRouter();
  return <MemberPicker guildId={guildId} sec="members" allowId value={[]} onChange={([m]) => router.push(`/dashboard/${guildId}/profile?u=${m.id}`)} />;
}
