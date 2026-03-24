import { useCallback, useMemo, useReducer } from "react";
import type { Firestore } from "firebase/firestore";
import { Document } from "../helpers/Document";
import type { DocumentData } from "../helpers/Document";
import { useConfigProvider } from "../../Provider/ConfigProvider";

// ============================================================================
// TYPES
// ============================================================================

interface DocumentOperationState {
  loading: boolean;
  error: Error | null;
}

type DocumentAction =
  | { type: "OPERATION_START" }
  | { type: "OPERATION_SUCCESS" }
  | { type: "OPERATION_ERROR"; payload: Error }
  | { type: "RESET" };

const initialState: DocumentOperationState = {
  loading: false,
  error: null,
};

const documentReducer = (
  state: DocumentOperationState,
  action: DocumentAction
): DocumentOperationState => {
  switch (action.type) {
    case "OPERATION_START":
      return { ...state, loading: true, error: null };
    case "OPERATION_SUCCESS":
      return { ...state, loading: false };
    case "OPERATION_ERROR":
      return { ...state, error: action.payload, loading: false };
    case "RESET":
      return initialState;
    default:
      return state;
  }
};

export interface UseDocumentOperationsConfig {
  collectionName: string;
  documentId: string;
  onError?: (error: Error) => void;
}

// ============================================================================
// HOOK
// ============================================================================

/**
 * Hook that wraps the Document class and provides all document operations
 * with loading and error state management.
 */
export const useDocumentOperations = ({
  collectionName,
  documentId,
  onError,
}: UseDocumentOperationsConfig) => {
  const { firestore } = useConfigProvider();
  const [state, dispatch] = useReducer(documentReducer, initialState);

  const document = useMemo(
    () =>
      new Document({
        id: documentId,
        firestore,
        $collection: collectionName,
      }),
    [firestore, collectionName, documentId]
  );

  const handleError = useCallback(
    (error: Error) => {
      dispatch({ type: "OPERATION_ERROR", payload: error });
      onError?.(error);
    },
    [onError]
  );

  // -------------------------------------------------------------------------
  // READ OPERATIONS
  // -------------------------------------------------------------------------

  const getDocument = useCallback(
    async (docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.getDocument(docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const documentExists = useCallback(
    async (docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.documentExists(docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const getDocumentFields = useCallback(
    async (fields: string[], docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.getDocumentFields(fields, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const fieldExists = useCallback(
    async (field: string, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.fieldExists(field, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const documentWithFieldExists = useCallback(
    async (field: string, value?: any) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.documentWithFieldExists(field, value);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const exportAsJSON = useCallback(
    async (docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.exportAsJSON(docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  // -------------------------------------------------------------------------
  // WRITE OPERATIONS
  // -------------------------------------------------------------------------

  const createDocument = useCallback(
    async (data: DocumentData, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        const result = await document.createDocument(data, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
        return result;
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const setDocument = useCallback(
    async (data: DocumentData, docId?: string, merge = false) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.setDocument(data, docId, merge);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const updateDocument = useCallback(
    async (data: Partial<DocumentData>, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.updateDocument(data, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const deleteDocument = useCallback(
    async (docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.deleteDocument(docId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  // -------------------------------------------------------------------------
  // ARRAY & FIELD OPERATIONS
  // -------------------------------------------------------------------------

  const incrementField = useCallback(
    async (field: string, value = 1, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.incrementField(field, value, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const addToArray = useCallback(
    async (field: string, element: any, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.addToArray(field, element, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const removeFromArray = useCallback(
    async (field: string, element: any, docId?: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.removeFromArray(field, element, docId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  // -------------------------------------------------------------------------
  // UTILITY OPERATIONS
  // -------------------------------------------------------------------------

  const cloneDocument = useCallback(
    async (sourceDocId: string, targetDocId: string) => {
      try {
        dispatch({ type: "OPERATION_START" });
        await document.cloneDocument(sourceDocId, targetDocId);
        dispatch({ type: "OPERATION_SUCCESS" });
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        handleError(err);
        throw err;
      }
    },
    [document, handleError]
  );

  const getDocumentSize = useCallback(
    (data: DocumentData) => document.getDocumentSize(data),
    [document]
  );

  const reset = useCallback(() => {
    dispatch({ type: "RESET" });
  }, []);

  return {
    document,

    // Read
    getDocument,
    documentExists,
    getDocumentFields,
    fieldExists,
    documentWithFieldExists,
    exportAsJSON,
    getDocumentSize,

    // Write
    createDocument,
    setDocument,
    updateDocument,
    deleteDocument,

    // Array/Field
    incrementField,
    addToArray,
    removeFromArray,

    // Utility
    cloneDocument,

    // State
    loading: state.loading,
    error: state.error,
    reset,
  };
};
