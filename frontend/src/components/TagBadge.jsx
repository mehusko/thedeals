import React from "react";
import { Flame, Zap, AlertOctagon, Repeat, BadgePercent } from "lucide-react";

const TAG_CONFIG = {
  HOT: { className: "tag-hot", Icon: Flame, label: "Hot" },
  URGENT: { className: "tag-urgent", Icon: Zap, label: "Urgent" },
  EMERGENCY: { className: "tag-emergency", Icon: AlertOctagon, label: "Emergency" },
  EXCHANGE: { className: "tag-exchange", Icon: Repeat, label: "Exchange" },
  OFFER: { className: "tag-offer", Icon: BadgePercent, label: "Offer" },
};

const TagBadge = ({ tag }) => {
  const cfg = TAG_CONFIG[tag?.toUpperCase?.()];
  if (!cfg) return null;
  const { Icon, className, label } = cfg;
  return (
    <span className={`tag-badge ${className}`} data-testid={`tag-${tag.toLowerCase()}`}>
      <Icon className="w-3 h-3" strokeWidth={2.5} aria-hidden="true" />
      {label}
    </span>
  );
};

export default TagBadge;
export { TAG_CONFIG };
