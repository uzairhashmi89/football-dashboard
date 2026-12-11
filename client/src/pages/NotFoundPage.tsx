import { Compass } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/EmptyState';
import { useDocumentTitle } from '../lib/hooks';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="This page does not exist."
      action={
        <Link to="/" className="text-sm font-medium text-accent hover:underline">
          Back to the overview
        </Link>
      }
    />
  );
}
