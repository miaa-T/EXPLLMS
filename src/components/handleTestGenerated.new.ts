const handleTestGenerated = async (testCode: string, testFilePath: string) => {
  try {
    // Get current file info
    const currentFile = files.find(f => f.id === activeFileId);
    if (!currentFile) {
      toast.error('Could not determine current file');
      return;
    }
    
    // Create file path in the same directory as the source file
    const dirPath = currentFile.path.substring(0, currentFile.path.lastIndexOf('/'));
    const fullPath = `${dirPath}/${testFilePath}`;
    
    // Create new file data
    const fileData = {
      name: testFilePath,
      path: fullPath,
      content: testCode,
      language: testFilePath.endsWith('.tsx') || testFilePath.endsWith('.ts') ? 'typescript' : 'javascript'
    };

    // Check if test file already exists
    const existingFile = files.find(f => f.path === fullPath);
    if (existingFile) {
      // Update existing file
      await fileSystemManager.updateFile(fullPath, testCode);
      const updatedFiles = files.map(f => 
        f.id === existingFile.id ? { ...f, content: testCode } : f
      );
      setFiles(updatedFiles);
    } else {
      // Create new file
      await handleAddFile(fileData);
    }

    // Set the test file as active
    const newFileId = fullPath;
    setActiveFileId(newFileId);
    
  } catch (error) {
    console.error('Error handling test generation:', error);
    toast.error('Failed to create/update test file');
  }
};
