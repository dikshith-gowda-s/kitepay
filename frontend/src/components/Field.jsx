export default function Field({ label, onChange, required = true, ...rest }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <input
        {...rest}
        required={required}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 w-full rounded-xl border border-card2 bg-card px-4 outline-none focus:border-teal"
      />
    </label>
  )
}