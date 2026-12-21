/**
 * Fixed ambient backdrop for the public landing page: a soft radial wash plus
 * slowly drifting aurora blooms that give the glass surfaces something to
 * refract. Purely decorative.
 */
export function LandingBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(125%_85%_at_50%_-15%,#FFFFFF_0%,#F2F5FF_42%,#EDF1FF_68%,#F8FAFC_100%)] dark:bg-[radial-gradient(125%_85%_at_50%_-15%,#141C2C_0%,#0B0F17_52%,#070A10_100%)]" />
      <div className="absolute -left-40 -top-44 h-[28rem] w-[28rem] animate-aurora rounded-full bg-[#2563EB]/20 blur-[110px] dark:bg-[#2563EB]/30" />
      <div className="absolute -right-44 top-1/4 h-[32rem] w-[32rem] animate-aurora-reverse rounded-full bg-[#7C3AED]/[0.16] blur-[130px] dark:bg-[#7C3AED]/[0.24]" />
      <div className="absolute -bottom-48 left-1/3 h-[26rem] w-[26rem] animate-aurora rounded-full bg-[#22D3EE]/[0.14] blur-[120px] dark:bg-[#22D3EE]/[0.18]" />
    </div>
  );
}
