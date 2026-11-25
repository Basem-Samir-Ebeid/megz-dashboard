export default function Loading() {
  return (
    <div className="skel-wrap" aria-busy="true">
      <div className="skel skel-title" />
      <div className="skel-grid">
        {[0, 1, 2, 3, 4, 5].map((i) => <div key={i} className="skel skel-card" />)}
      </div>
    </div>
  );
}
