import PageHeader from '../../../../components/common/PageHeader';
import PackageTab from './PackageTab';

export default function PackagePage() {
  return (
    <div>
      <PageHeader title="Package" subtitle="Your current package and available plans." />
      <PackageTab />
    </div>
  );
}
