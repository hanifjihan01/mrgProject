import React from "react";

export default function Brand() {
  return <span className="brand">
    <img src={process.env.PUBLIC_URL + "/mrg-mark.svg"} alt="" />
    <img src={process.env.PUBLIC_URL + "/mrg-type.svg"} alt="MRG" />
  </span>;
}
