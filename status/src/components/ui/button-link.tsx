import type { JSX } from "react";
import { Link, type LinkProps } from "react-router";

import baseStyles from "./base.module.css";

export function ButtonLink(props: LinkProps): JSX.Element {
  return <Link className={baseStyles.button} data-button="" {...props} />;
}
