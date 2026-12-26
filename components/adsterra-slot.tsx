export function AdsterraSlot() {
  const configured = Boolean(process.env.NEXT_PUBLIC_ADSTERRA_ZONE_ID && process.env.NEXT_PUBLIC_ADSTERRA_SCRIPT_URL);
  return (
    <aside className="adsterra-slot" aria-label="Advertisement">
      <div className="adsterra-kicker"><span>SPONSORED</span><span>ADVERTISEMENT</span></div>
      {configured ? (
        <div className="adsterra-live" data-adsterra-zone={process.env.NEXT_PUBLIC_ADSTERRA_ZONE_ID}>
          <span>Ad placement</span>
        </div>
      ) : (
        <div className="adsterra-placeholder">
          <span className="adsterra-mark">A</span>
          <div><strong>Partner with MintOS</strong><p>Premium advertising space for Web3 projects and tools.</p></div>
          <span className="adsterra-coming">AD SPACE</span>
        </div>
      )}
    </aside>
  );
}
