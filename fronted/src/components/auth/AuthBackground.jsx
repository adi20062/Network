/**
 * Animated curved green gradient backdrop inspired by CodePen WNpWeWw.
 * Transitions position & symmetry purely via React mode state (`login` vs `register`).
 */
export default function AuthBackground() {
  return (
    <div aria-hidden="true" className="hidden md:block">
      <div className="np-auth-curtain">
        <div className="pointer-events-none absolute -bottom-24 left-12 h-72 w-72 rounded-full bg-white/10 blur-3xl" />
        <div className="pointer-events-none absolute right-20 top-24 h-64 w-64 rounded-full bg-emerald-200/15 blur-3xl" />
      </div>
    </div>
  );
}
