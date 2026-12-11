import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { captureModelQueries } from '../../api/queries/capture-models';
import { ReviewTaskDto, MadocAnnotationDocumentDto } from '@dissco-cs/shared-types';
import { revisionDocument, setFieldValue, DocumentPath } from '../../utility/annotation-document';

// The document to show for a review row: fetches the revision and the capture model, and returns
// the reviewer's local correction when there is one, otherwise this submission's own fields
// (revisionDocument), not those of other contributions to the same model.
export function useReviewRevisionDocument(
  row: ReviewTaskDto,
  editedDocument: MadocAnnotationDocumentDto | undefined,
  onDocumentChange: (rowId: string, document: MadocAnnotationDocumentDto) => void
) {
  const revisionQuery = useQuery(captureModelQueries.revision(row.revisionId));
  const modelQuery = useQuery(captureModelQueries.model(revisionQuery.data?.captureModelId));

  // Memoized: revisionDocument gives a field without its own copy a new id on every call, and a new
  // id remounts that field, which drops what the reviewer is half-way typing (e.g. a day without a month).
  const ownDocument = useMemo(
    () => (modelQuery.data && row.revisionId ? revisionDocument(modelQuery.data.document, row.revisionId) : undefined),
    [modelQuery.data, row.revisionId]
  );
  const currentDocument: MadocAnnotationDocumentDto | undefined = ownDocument && (editedDocument ?? ownDocument);

  const handleChange = (path: DocumentPath, value: unknown) => {
    if (!currentDocument) return;
    onDocumentChange(row.id, setFieldValue(currentDocument, path, value, row.revisionId as string));
  };

  return { revisionQuery, modelQuery, currentDocument, handleChange };
}
