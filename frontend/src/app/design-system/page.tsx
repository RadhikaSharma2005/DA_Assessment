import type { Metadata } from "next";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Skeleton,
  SkeletonText,
  Spinner,
} from "@/components/ui";
import styles from "./page.module.css";
import { TableDemo } from "./TableDemo";

export const metadata: Metadata = {
  title: "Design system",
  description: "Every component in the Tally design system, in every state.",
};

/**
 * A living reference for the design system, served at /design-system.
 *
 * This is a server component: it renders to static HTML and ships no
 * JavaScript. Nothing on the page needs to respond to the user, so it does
 * not need "use client".
 */
export default function DesignSystemPage() {
  return (
    <main className={styles.page}>
      <header className={styles.pageHeader}>
        <p className={styles.eyebrow}>Tally</p>
        <h1 className={styles.pageTitle}>Design system</h1>
        <p className={styles.pageLead}>
          Every primitive, in every state. Toggle your OS between light and
          dark to check both themes, and narrow the window to 360px to check
          the responsive behaviour.
        </p>
      </header>

      {/* ---------------------------------------------------------------
          Colour
          --------------------------------------------------------------- */}
      <Section
        title="Colour"
        description="Semantic tokens. Components never reference the raw palette."
      >
        <div className={styles.swatchGrid}>
          <Swatch name="--bg-surface" />
          <Swatch name="--bg-surface-sunken" />
          <Swatch name="--bg-canvas" />
          <Swatch name="--action-bg" />
          <Swatch name="--action-subtle-bg" />
          <Swatch name="--danger-bg" />
          <Swatch name="--coin-bg" />
          <Swatch name="--border-default" />
        </div>
      </Section>

      {/* ---------------------------------------------------------------
          Type
          --------------------------------------------------------------- */}
      <Section title="Type scale" description="A 1.2 modular scale.">
        <div className={styles.typeStack}>
          <TypeRow token="--text-4xl" label="Hero metric" />
          <TypeRow token="--text-3xl" label="Page title" />
          <TypeRow token="--text-2xl" label="Section heading" />
          <TypeRow token="--text-xl" label="Card title" />
          <TypeRow token="--text-lg" label="Body" />
          <TypeRow token="--text-md" label="Base UI" />
          <TypeRow token="--text-sm" label="Table body" />
          <TypeRow token="--text-xs" label="Labels and badges" />
        </div>
      </Section>

      {/* ---------------------------------------------------------------
          Button
          --------------------------------------------------------------- */}
      <Section
        title="Button"
        description="Four variants, three sizes. Loading holds the button's width so the layout never shifts."
      >
        <Row label="Variants">
          <Button variant="primary">Redeem</Button>
          <Button variant="secondary">Cancel</Button>
          <Button variant="ghost">Clear filters</Button>
          <Button variant="danger">Delete</Button>
        </Row>

        <Row label="Sizes">
          <Button size="sm">Small</Button>
          <Button size="md">Medium</Button>
          <Button size="lg">Large</Button>
        </Row>

        <Row label="Loading">
          <Button isLoading>Redeem</Button>
          <Button variant="secondary" isLoading>
            Cancel
          </Button>
          <Button variant="danger" isLoading>
            Delete
          </Button>
        </Row>

        <Row label="Disabled">
          <Button disabled>Redeem</Button>
          <Button variant="secondary" disabled>
            Cancel
          </Button>
          <Button variant="ghost" disabled>
            Clear
          </Button>
        </Row>

        <Row label="Full width">
          <div className={styles.fullWidthDemo}>
            <Button fullWidth>Confirm redemption</Button>
          </div>
        </Row>
      </Section>

      {/* ---------------------------------------------------------------
          Badge
          --------------------------------------------------------------- */}
      <Section
        title="Badge"
        description="Payment status and coin counts. Tones map onto the status tokens."
      >
        <Row label="Tones">
          <Badge tone="success" withDot>
            Success
          </Badge>
          <Badge tone="pending" withDot>
            Pending
          </Badge>
          <Badge tone="failed" withDot>
            Failed
          </Badge>
          <Badge tone="neutral">Refunded</Badge>
          <Badge tone="brand">Groceries</Badge>
          <Badge tone="coin">+42 coins</Badge>
        </Row>

        <Row label="Small">
          <Badge tone="success" size="sm" withDot>
            Success
          </Badge>
          <Badge tone="failed" size="sm" withDot>
            Failed
          </Badge>
          <Badge tone="coin" size="sm">
            +8
          </Badge>
        </Row>
      </Section>

      {/* ---------------------------------------------------------------
          Card
          --------------------------------------------------------------- */}
      <Section
        title="Card"
        description="Composed from header, body and footer, or used as a plain surface."
      >
        <div className={styles.cardGrid}>
          <Card elevation="flat" padding="none">
            <CardHeader
              title="Spend by category"
              description="Last 30 days"
              action={
                <Button size="sm" variant="ghost">
                  View all
                </Button>
              }
            />
            <CardBody>
              <p className={styles.muted}>
                Chart goes here once the dataset is loaded.
              </p>
            </CardBody>
            <CardFooter>
              <Button size="sm" variant="secondary">
                Export
              </Button>
              <Button size="sm">Apply</Button>
            </CardFooter>
          </Card>

          <Card elevation="raised">
            <p className={styles.metricLabel}>Coin balance</p>
            <p className={styles.metricValue}>2,480</p>
            <Badge tone="coin" size="sm">
              +124 this month
            </Badge>
          </Card>
        </div>
      </Section>

      {/* ---------------------------------------------------------------
          Table
          --------------------------------------------------------------- */}
      <Section
        title="Table"
        description="Hand-built, no component library. Sticky header, sortable columns, keyboard-navigable rows, and loading / empty / error states."
      >
        <TableDemo />
      </Section>

      {/* ---------------------------------------------------------------
          Loading
          --------------------------------------------------------------- */}
      <Section
        title="Loading"
        description="Skeletons mirror the shape of the content they replace."
      >
        <Row label="Spinner">
          <Spinner size="sm" />
          <Spinner size="md" />
          <Spinner size="lg" />
        </Row>

        <div className={styles.cardGrid}>
          <Card>
            <SkeletonText lines={4} />
          </Card>
          <Card>
            <div className={styles.skeletonRow}>
              <Skeleton shape="circle" />
              <div className={styles.skeletonRowText}>
                <Skeleton width="70%" />
                <Skeleton width="40%" />
              </div>
            </div>
          </Card>
        </div>
      </Section>
    </main>
  );
}

/* -----------------------------------------------------------------
   Local presentation helpers.

   These exist only to lay out this page, so they live here rather than
   in components/ui — putting them in the design system would mean
   shipping demo scaffolding as if it were a product component.
   ----------------------------------------------------------------- */

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={styles.section}>
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>{title}</h2>
        {description ? (
          <p className={styles.sectionDescription}>{description}</p>
        ) : null}
      </div>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className={styles.row}>
      <p className={styles.rowLabel}>{label}</p>
      <div className={styles.rowItems}>{children}</div>
    </div>
  );
}

function Swatch({ name }: { name: string }) {
  return (
    <div className={styles.swatch}>
      <div
        className={styles.swatchChip}
        style={{ backgroundColor: `var(${name})` }}
      />
      <code className={styles.swatchName}>{name}</code>
    </div>
  );
}

function TypeRow({ token, label }: { token: string; label: string }) {
  return (
    <div className={styles.typeRow}>
      <span className={styles.typeSample} style={{ fontSize: `var(${token})` }}>
        {label}
      </span>
      <code className={styles.typeToken}>{token}</code>
    </div>
  );
}
