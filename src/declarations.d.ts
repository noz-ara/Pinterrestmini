// Type declarations for packages without bundled TypeScript types

declare module 'react-responsive-masonry' {
    import { ReactNode, CSSProperties } from 'react';

    interface MasonryProps {
        children?: ReactNode;
        columnsCount?: number;
        gutter?: string;
        style?: CSSProperties;
        className?: string;
    }

    interface ResponsiveMasonryProps {
        children?: ReactNode;
        columnsCountBreakPoints?: Record<number, number>;
        style?: CSSProperties;
        className?: string;
    }

    export function ResponsiveMasonry(props: ResponsiveMasonryProps): JSX.Element;
    export default function Masonry(props: MasonryProps): JSX.Element;
}
