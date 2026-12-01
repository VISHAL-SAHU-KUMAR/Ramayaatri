import { MapPin } from "lucide-react";

interface BrandProps {
  inverse?: boolean;
  compact?: boolean;
}

export default function Brand({ inverse = false, compact = false }: BrandProps) {
  return (
    <span className={`brand ${inverse ? "brand-inverse" : ""}`}>
      <span className="brand-mark" aria-hidden="true">
        <MapPin size={compact ? 22 : 25} strokeWidth={2.2} />
        <span className="brand-route" />
      </span>
      <span className="brand-word">ramayaatri<span className="brand-dot">.</span></span>
    </span>
  );
}
