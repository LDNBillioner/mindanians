-- CreateTable
CREATE TABLE "Topic" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "slug" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "promptQuestion" TEXT NOT NULL,
    "groundedContext" TEXT NOT NULL,
    "sourceReferences" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "LearningSession" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionToken" TEXT NOT NULL,
    "currentState" TEXT NOT NULL,
    "selectedTopicId" TEXT,
    "diagnosticScores" TEXT,
    "pendingMicroDrill" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "LearningSession_selectedTopicId_fkey" FOREIGN KEY ("selectedTopicId") REFERENCES "Topic" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ModuleProgress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'locked',
    "attemptNumber" INTEGER NOT NULL DEFAULT 0,
    "latestScores" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ModuleProgress_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "DraftSubmission" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "reflectionStrong" TEXT NOT NULL,
    "reflectionWeak" TEXT NOT NULL,
    "wordCount" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DraftSubmission_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "EvaluationLog" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sessionId" TEXT NOT NULL,
    "moduleId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "evaluationJson" TEXT NOT NULL,
    "isPassed" BOOLEAN NOT NULL,
    "tier" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "EvaluationLog_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "LearningSession" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "Topic_slug_key" ON "Topic"("slug");

-- CreateIndex
CREATE INDEX "Topic_slug_idx" ON "Topic"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "LearningSession_sessionToken_key" ON "LearningSession"("sessionToken");

-- CreateIndex
CREATE INDEX "LearningSession_sessionToken_idx" ON "LearningSession"("sessionToken");

-- CreateIndex
CREATE INDEX "LearningSession_currentState_idx" ON "LearningSession"("currentState");

-- CreateIndex
CREATE INDEX "ModuleProgress_sessionId_idx" ON "ModuleProgress"("sessionId");

-- CreateIndex
CREATE INDEX "ModuleProgress_moduleId_idx" ON "ModuleProgress"("moduleId");

-- CreateIndex
CREATE UNIQUE INDEX "ModuleProgress_sessionId_moduleId_key" ON "ModuleProgress"("sessionId", "moduleId");

-- CreateIndex
CREATE INDEX "DraftSubmission_sessionId_idx" ON "DraftSubmission"("sessionId");

-- CreateIndex
CREATE UNIQUE INDEX "DraftSubmission_sessionId_moduleId_key" ON "DraftSubmission"("sessionId", "moduleId");

-- CreateIndex
CREATE INDEX "EvaluationLog_sessionId_idx" ON "EvaluationLog"("sessionId");

-- CreateIndex
CREATE INDEX "EvaluationLog_moduleId_idx" ON "EvaluationLog"("moduleId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationLog_sessionId_moduleId_attemptNumber_key" ON "EvaluationLog"("sessionId", "moduleId", "attemptNumber");
