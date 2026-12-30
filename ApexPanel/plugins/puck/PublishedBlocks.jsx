import { Render } from '@puckeditor/core';
import { config } from './blocks';

export default function PublishedBlocks({ data }) {
  return <Render config={config} data={data} />;
}
