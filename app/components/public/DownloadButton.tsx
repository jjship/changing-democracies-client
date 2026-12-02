import { FC } from "react";
import { storageFileUrl } from "@/utils/storage";

type DownloadButtonProps = {
  path: string;
  label: string;
};

export const DownloadButton: FC<DownloadButtonProps> = ({ path, label }) => (
  <a
    href={storageFileUrl(path)}
    className="inline-block rounded bg-darkRed px-4 py-2 text-white"
    target="_blank"
    rel="noopener noreferrer"
  >
    {label}
  </a>
);
