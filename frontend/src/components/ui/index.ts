/**
 * Public surface of the design system.
 *
 * Feature code imports from here rather than reaching into individual
 * folders, so a component can be moved or renamed without touching call
 * sites:
 *
 *   import { Button, Card, Badge } from "@/components/ui";
 */

export { Avatar } from "./Avatar/Avatar";
export type { AvatarProps } from "./Avatar/Avatar";

export { Badge } from "./Badge/Badge";
export type { BadgeProps, BadgeTone } from "./Badge/Badge";

export { Button } from "./Button/Button";
export type { ButtonProps, ButtonSize, ButtonVariant } from "./Button/Button";

export { Card, CardBody, CardFooter, CardHeader } from "./Card/Card";
export type { CardHeaderProps, CardProps } from "./Card/Card";

export { Input } from "./Input/Input";
export type { InputProps } from "./Input/Input";

export { Modal } from "./Modal/Modal";
export type { ModalProps } from "./Modal/Modal";

export { Pagination } from "./Pagination/Pagination";
export type { PaginationProps } from "./Pagination/Pagination";

export { Select } from "./Select/Select";
export type { SelectOption, SelectProps } from "./Select/Select";

export { Skeleton, SkeletonText } from "./Skeleton/Skeleton";
export type { SkeletonProps, SkeletonTextProps } from "./Skeleton/Skeleton";

export { Spinner } from "./Spinner/Spinner";
export type { SpinnerProps } from "./Spinner/Spinner";

export { StatCard } from "./StatCard/StatCard";
export type { StatCardProps } from "./StatCard/StatCard";

export { Table } from "./Table/Table";
export type { TableProps } from "./Table/Table";
export type { Column, SortDirection, SortState } from "./Table/types";
