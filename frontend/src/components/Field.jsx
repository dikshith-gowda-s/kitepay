export default function Field({ label, type = 'text', value, onChange, placeholder }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm text-muted">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        required
        className="h-12 w-full rounded-xl border border-card2 bg-card px-4 outline-none focus:border-teal"
      />
    </label>
  )
}