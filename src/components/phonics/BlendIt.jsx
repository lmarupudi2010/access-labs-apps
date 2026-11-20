import React, { useEffect, useState } from "react";
import { DragDropContext, Droppable, Draggable } from "@hello-pangea/dnd";
import { RotateCcw, Check, ChevronRight } from "lucide-react";
import LessonStage from "@/components/phonics/LessonStage";
import SoundButton from "@/components/phonics/SoundButton";
import { speak, stopSpeaking } from "@/lib/phonicsSpeech";

const makeTiles = (letters) => letters.map((letter, i) => ({ uid: `${letter}-${i}`, letter }));

// Blend it: drag the letter tiles into the boxes to build the word, then hear
// what you made. Tapping a tile works too, so it is just as usable on a phone
// as with a mouse.
export default function BlendIt({ content }) {
  const words = content?.words || [];
  const [index, setIndex] = useState(0);
  const word = words[index];
  const [pool, setPool] = useState([]);
  const [slots, setSlots] = useState([]);

  useEffect(() => {
    setPool(makeTiles(word?.letters || String(word?.word || "").split("")));
    setSlots([]);
  }, [word]);

  useEffect(() => () => stopSpeaking(), []);

  const built = slots.map((tile) => tile.letter).join("");
  const correct = !!word && built.toLowerCase() === String(word.word).toLowerCase();

  useEffect(() => {
    if (correct) speak(word.word, { rate: 0.68 });
  }, [correct, word]);

  if (!word) {
    return <p className="text-center text-muted-foreground py-10">This lesson has no words to build yet.</p>;
  }

  const toSlots = (uid) => {
    const tile = pool.find((t) => t.uid === uid);
    if (!tile) return;
    setPool(pool.filter((t) => t.uid !== uid));
    setSlots([...slots, tile]);
  };

  const toPool = (uid) => {
    const tile = slots.find((t) => t.uid === uid);
    if (!tile) return;
    setSlots(slots.filter((t) => t.uid !== uid));
    setPool([...pool, tile]);
  };

  const onDragEnd = (result) => {
    if (!result.destination) return;
    const from = result.source.droppableId;
    const to = result.destination.droppableId;
    if (from === "pool" && to === "slots") toSlots(result.draggableId);
    if (from === "slots" && to === "pool") toPool(result.draggableId);
  };

  const reset = () => {
    setPool(makeTiles(word?.letters || String(word?.word || "").split("")));
    setSlots([]);
  };

  return (
    <LessonStage
      stepLabel={`Word ${index + 1} of ${words.length}`}
      prompt="Build the word you hear"
      audio={<SoundButton say={String(word.word)} label="Hear the word" />}
      practice={
        <>
          <DragDropContext onDragEnd={onDragEnd}>
            <Droppable droppableId="slots" direction="horizontal">
              {(dropProvided, dropSnapshot) => (
                <div
                  ref={dropProvided.innerRef}
                  {...dropProvided.droppableProps}
                  className={`flex items-center justify-center gap-2 min-h-[92px] rounded-2xl border-2 border-dashed p-3 transition-colors ${
                    correct
                      ? "border-primary bg-primary/10"
                      : dropSnapshot.isDraggingOver
                        ? "border-accent bg-accent/10"
                        : "border-border"
                  }`}
                >
                  {slots.map((tile, tileIndex) => (
                    <Draggable draggableId={tile.uid} index={tileIndex} key={tile.uid}>
                      {(dragProvided, dragSnapshot) => (
                        <button
                          type="button"
                          ref={dragProvided.innerRef}
                          {...dragProvided.draggableProps}
                          {...dragProvided.dragHandleProps}
                          onClick={() => toPool(tile.uid)}
                          className={`w-14 h-16 rounded-xl bg-card border-2 border-primary/30 text-2xl font-extrabold text-foreground shadow-sm ${
                            dragSnapshot.isDragging ? "rotate-2" : ""
                          }`}
                        >
                          {tile.letter}
                        </button>
                      )}
                    </Draggable>
                  ))}
                  {dropProvided.placeholder}
                </div>
              )}
            </Droppable>

            <Droppable droppableId="pool" direction="horizontal">
              {(dropProvided) => (
                <div
                  ref={dropProvided.innerRef}
                  {...dropProvided.droppableProps}
                  className="mt-5 flex flex-wrap items-center justify-center gap-2 min-h-[80px]"
                >
                  {pool.map((tile, tileIndex) => (
                    <Draggable draggableId={tile.uid} index={tileIndex} key={tile.uid}>
                      {(dragProvided, dragSnapshot) => (
                        <button
                          type="button"
                          ref={dragProvided.innerRef}
                          {...dragProvided.draggableProps}
                          {...dragProvided.dragHandleProps}
                          onClick={() => toSlots(tile.uid)}
                          className={`w-14 h-16 rounded-xl bg-muted border border-border text-2xl font-extrabold text-foreground ${
                            dragSnapshot.isDragging ? "rotate-2 ring-2 ring-accent" : ""
                          }`}
                        >
                          {tile.letter}
                        </button>
                      )}
                    </Draggable>
                  ))}
                  {dropProvided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1.5 min-h-[52px] px-5 rounded-2xl bg-muted font-semibold hover:bg-muted/70"
            >
              <RotateCcw className="w-4 h-4" /> Start again
            </button>
            {correct && index + 1 < words.length && (
              <button
                type="button"
                onClick={() => setIndex(index + 1)}
                className="inline-flex items-center gap-1.5 min-h-[52px] px-5 rounded-2xl bg-primary text-primary-foreground font-semibold"
              >
                Next word <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {correct && (
            <p
              role="status"
              aria-live="polite"
              className="mt-5 inline-flex items-center gap-2 text-lg font-bold text-primary"
            >
              <Check className="w-5 h-5" /> You built “{String(word.word)}”.
            </p>
          )}
        </>
      }
    />
  );
}