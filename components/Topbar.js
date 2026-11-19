import Link from 'next/link';

export default function Topbar({ user }) {
  const avatar = user?.avatar
    ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=64`
    : 'https://cdn.discordapp.com/embed/avatars/0.png';
  return (
    <header className="topbar">
      <div className="topbar-in">
        <Link href="/" className="brand"><span className="logo">M</span>MeGz</Link>
        {user ? (
          <div className="user">
            <img src={avatar} alt="" />
            <span>{user.name}</span>
            <a href="/api/auth/logout" className="btn sm ghost">خروج</a>
          </div>
        ) : (
          <a href="/api/auth/login" className="btn sm primary">تسجيل الدخول</a>
        )}
      </div>
    </header>
  );
}
