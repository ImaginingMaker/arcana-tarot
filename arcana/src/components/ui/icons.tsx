import type { ReactNode, SVGProps } from 'react';

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'children' | 'width' | 'height'> {
  size?: number | string;
}

interface IconBaseProps extends IconProps {
  children: ReactNode;
}

/**
 * ARCANA 图标规范：统一 20×20 网格、1.5 描边、圆头圆角，并让图形几何中心落在 (10, 10)。
 * 图标继承 currentColor，放进圆形按钮或文字行时无需再用 font-size / padding 微调位置。
 */
function IconBase({ size = 18, className, children, ...rest }: IconBaseProps) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {children}
    </svg>
  );
}

export function SettingsIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 6h8.5M15.5 6h1M3.5 14h2M9 14h7.5" />
      <circle cx="13.75" cy="6" r="1.75" />
      <circle cx="7.25" cy="14" r="1.75" />
    </IconBase>
  );
}

export function CloseIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 5l10 10M15 5 5 15" />
    </IconBase>
  );
}

export function PlusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 4.5v11M4.5 10h11" />
    </IconBase>
  );
}

export function MinusIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4.5 10h11" />
    </IconBase>
  );
}

export function ChevronLeftIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M12.5 5 7.5 10l5 5" />
    </IconBase>
  );
}

export function ChevronRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M7.5 5l5 5-5 5" />
    </IconBase>
  );
}

export function ChevronDownIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 7.5 10 12.5 15 7.5" />
    </IconBase>
  );
}

export function ChevronUpIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M5 12.5 10 7.5 15 12.5" />
    </IconBase>
  );
}

export function ArrowRightIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3.5 10h13M11.5 5l5 5-5 5" />
    </IconBase>
  );
}

export function SparkIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M10 2.5c.8 4.2 3.3 6.7 7.5 7.5-4.2.8-6.7 3.3-7.5 7.5-.8-4.2-3.3-6.7-7.5-7.5 4.2-.8 6.7-3.3 7.5-7.5Z" />
    </IconBase>
  );
}

export function SwipeIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 10h14M6.5 6.5 3 10l3.5 3.5M13.5 6.5 17 10l-3.5 3.5" />
    </IconBase>
  );
}

export function PinchIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M3 10h4.5M5 7.5 7.5 10 5 12.5M17 10h-4.5M15 7.5 12.5 10 15 12.5" />
    </IconBase>
  );
}

export function FistIcon(props: IconProps) {
  return (
    <IconBase {...props}>
      <path d="M4 9V6.5a1.5 1.5 0 0 1 3 0V9" />
      <path d="M7 9V5a1.5 1.5 0 0 1 3 0V9" />
      <path d="M10 9V5a1.5 1.5 0 0 1 3 0V9" />
      <path d="M13 9V6.5a1.5 1.5 0 0 1 3 0V9" />
      <path d="M4 9v4.5C4 15.7 5.7 17.5 8 17.5h4c2.3 0 4-1.8 4-4V9" />
    </IconBase>
  );
}
